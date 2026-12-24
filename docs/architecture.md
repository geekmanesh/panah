# Architecture

Panah is a **privacy-oriented chat platform**: direct messages and groups, **username + password only** (no email or phone), **minimal data collection**, and **low-latency delivery** over persistent connections with PostgreSQL as the source of truth.

## Goals and constraints

| Goal | Architectural implication |
| --- | --- |
| Fast, reliable chat | WebSockets for live delivery; REST for history and commands; idempotent sends |
| Minimal tracking | No product analytics, no contact graph from PII; optional features (read receipts, typing) off by default |
| No email / phone | Username-centric signup on the identity module |
| Internal team, clear ownership | Monorepo: one NestJS modular monolith + Next.js client; docs and ADRs beside code |
| Security-first | JWT with short access tokens; every room action checked against membership |

## System context

```mermaid
flowchart TB
  subgraph client [Browser]
    Web[Next.js app]
  end

  subgraph panah [Panah monorepo]
    API[NestJS API]
  end

  subgraph data [Data plane]
    PG[(PostgreSQL)]
  end

  Web -->|HTTPS JSON| API
  Web -->|WSS /ws/chat/| API
  API --> PG
```

- **Next.js** is the only user-facing UI (App Router).
- **REST today** is identity, health, rooms, membership, message send, and history. Health returns `{ "status": "ok" }` only after `SELECT 1` succeeds.
- **WebSockets** carry live `message.new` fan-out at `/ws/chat/` ([ADR 0005](adr/0005-realtime-session.md)). One API process fans out in memory. Redis is the multi-instance fan-out path.

## Stack (decided)

| Layer | Choice | Notes |
| --- | --- | --- |
| API | **NestJS** | `server/`. DDD and four layers per module ([ADR 0008](adr/0008-nestjs-ddd.md)) |
| Real-time | **NestJS WebSocket gateway** | Live at `/ws/chat/`. In-process fan-out for one instance. Redis remains the multi-instance path in [ADR 0005](adr/0005-realtime-session.md) |
| AuthN | **Username + password** → **JWT** | Access 15 minutes; refresh 7 days, rotated and revoked on logout |
| AuthZ | **Room membership** | Required on every chat read/write once chat exists |
| Primary DB | **PostgreSQL** | TypeORM migrations. `synchronize` off |
| Client | **Next.js** (App Router) + **TypeScript** | `client/`. Auth proxies unchanged |
| UI kit | **Tailwind CSS** + **shadcn/ui** | |
| Client data | **TanStack Query** | REST caching, retries, pagination |
| Live client | **Native WebSocket** | Server gateway exists; client `lib/ws` is not built yet |
| Packaging | **npm** | Pinned versions in `server/package-lock.json` |
| Local DB | **Docker Compose** | `server/docker-compose.yml` |
| Server shape | **Modular monolith** | One NestJS process ([ADR 0008](adr/0008-nestjs-ddd.md)) |

See [project-structure.md](project-structure.md) for directories and layer rules.

## Server: modular monolith

`server/` is one deployable. The identity module owns `users` and `refresh_tokens`. `app.module.ts` is the composition root: it connects PostgreSQL with a bounded pool and statement timeout, runs migrations when `MIGRATIONS_RUN` is true, and mounts HTTP adapters. It does not contain domain rules.

Modules do not import each other’s ORM records. A later chat module resolves a person through `GetActiveUser`. The Next.js program in `client/` is outside the monolith.

## Logical components

### 1. Identity (`src/identity/`)

- **User**: unique `username`, Argon2id password hash, `is_active`, integer id. No email or phone.
- **Use cases**: register, login, refresh (rotate), logout (revoke).
- **JWT**: `user_id`, `exp`, `iat`, `jti`, `token_use`.

### 2. Chat (`src/chat/`)

Domain, application, PostgreSQL persistence, REST, and the WebSocket gateway are implemented.

| Piece | Responsibility |
| --- | --- |
| Domain | `Room`, membership, `Message`, body/title/id rules |
| Application | Create DM or group, add/remove members, send, list rooms, page history |
| Presentation | REST rooms, membership, send, and history. WebSocket gateway at `/ws/chat/` |
| Authorization | Room membership on every read and write; missing rooms and non-members share one denial |

Send is idempotent on `(sender, client_id)`. Ordering uses a per-room `sequence`. A successful send means the message was accepted by the use case; it does not mean a recipient received it. Read receipts are out of the MVP ([ADR 0005](adr/0005-realtime-session.md)).

### 3. Web client (`client/`)

- **Routes**: `/login`, `/register`, `/` inbox, `/c/[roomId]` conversation.
- **Auth**: Next.js Route Handlers proxy the identity API. Access token in memory. Refresh token in an httpOnly cookie ([ADR 0004](adr/0004-browser-token-storage.md)).
- **No third-party analytics**.

## Trust boundaries

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant A as NestJS API
  participant D as PostgreSQL

  B->>N: Page load
  N->>A: POST /api/auth/login/
  A->>D: Verify username and password hash
  A-->>N: access + refresh JWT
  N-->>B: access in memory, refresh in httpOnly cookie
```

1. **Browser ↔ Next.js**: XSS is the main risk. Access JWT stays in memory. Refresh JWT is an `httpOnly` cookie set by a Next.js Route Handler ([ADR 0004](adr/0004-browser-token-storage.md)). Never use `localStorage` for tokens.
2. **Next.js ↔ API**: HTTPS only in production; CORS restricted to the client origin.
3. **WebSocket**: same user identity; room membership is checked on each send and on each `message.new` delivery.
4. **Logs**: no message body, no JWT, no passwords.

## Data and privacy posture

- **Stored now**: username, password hash, refresh-token ids, expiry, and revoke reason, timestamps.
- **Encryption**: TLS in production; no application-level encryption at rest; **not** end-to-end encrypted ([ADR 0009](adr/0009-encryption-and-threat-model.md)).
- **Stored now for chat**: room metadata, message text, membership.
- **Not stored**: email, phone, IP-based analytics, advertising ids, read receipts, typing indicators, “last seen”.
- **Retention (MVP)**: no message edit or delete, no room delete, no account erasure. Deactivation keeps message history ([ADR 0006](adr/0006-identity-and-retention.md)).

## Reliability patterns (chat)

| Concern | Approach |
| --- | --- |
| Duplicate sends | Client-generated `client_id` (UUID); unique per sender; server returns the same message on retry |
| Ordering | Server monotonic `sequence` per room |
| Missed events while offline | `GET /api/rooms/{id}/messages/?after_sequence=` after reconnect |
| Connection loss | Exponential backoff reconnect; replay pending outbound queue |
| Backpressure | 60 sends per user per minute; body max 8192 characters |

## Deployment topology (target)

```mermaid
flowchart LR
  LB[Reverse proxy TLS]
  FE[Next.js standalone]
  API[NestJS API]
  PG[(PostgreSQL)]

  LB --> FE
  LB --> API
  API --> PG
```

Terminate TLS at the proxy. Next.js and the API are separate processes. Add Redis beside PostgreSQL when more than one API instance must share `message.new` fan-out.

Local development can run the same three processes with the root `docker-compose.yml`: Postgres, the NestJS API, and the Next.js client. That Compose file is for local use. It is not the production TLS topology.

## Architecture decision records

| ADR | Title |
| --- | --- |
| [0001](adr/0001-monorepo-and-stack.md) | Monorepo. Backend stack superseded by 0008 |
| [0002](adr/0002-jwt-username-auth.md) | JWT, username-only identity |
| [0003](adr/0003-client-ui-stack.md) | Next.js App Router, shadcn/ui |
| [0004](adr/0004-browser-token-storage.md) | Access token in memory, refresh in httpOnly cookie |
| [0005](adr/0005-realtime-session.md) | One multiplexed WebSocket and send contract |
| [0006](adr/0006-identity-and-retention.md) | Username rules, JWT lifetimes, MVP retention |
| [0007](adr/0007-modular-monolith.md) | UI tree is `client/`. Server layout superseded by 0008 |
| [0008](adr/0008-nestjs-ddd.md) | NestJS, DDD, layered architecture |
| [0009](adr/0009-encryption-and-threat-model.md) | Encryption posture and MVP threat model |
| [0010](adr/0010-session-reuse-and-auth-abuse.md) | Refresh reuse detection and auth abuse controls |
