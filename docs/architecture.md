# Architecture

Panah is a **privacy-oriented chat platform**: direct messages and groups, **username + password only** (no email or phone), **minimal data collection**, and **low-latency delivery** over persistent connections with PostgreSQL as the source of truth.

## Goals and constraints

| Goal | Architectural implication |
| --- | --- |
| Fast, reliable chat | WebSockets for live delivery; REST for history and commands; idempotent sends |
| Minimal tracking | No product analytics, no contact graph from PII; optional features (read receipts, typing) off by default |
| No email / phone | Custom user model path: username-centric signup; remove mandatory email from auth flows |
| Internal team, clear ownership | Monorepo: Django API + Next.js UI; docs and ADRs beside code |
| Security-first | JWT with short access tokens; every room action checked against membership |

## System context

```mermaid
flowchart TB
  subgraph client [Browser]
    Web[Next.js app]
  end

  subgraph panah [Panah monorepo]
    API[Django REST API]
    WS[Django Channels WebSocket]
    Worker[Celery workers optional]
  end

  subgraph data [Data plane]
    PG[(PostgreSQL)]
    Redis[(Redis)]
  end

  Web -->|HTTPS JSON| API
  Web -->|WSS| WS
  API --> PG
  WS --> PG
  WS --> Redis
  API --> Redis
  Worker --> Redis
  Worker --> PG
```

- **Next.js** is the only user-facing UI (App Router). Django template pages in `server/` are legacy from the cookiecutter scaffold and are **not** the product surface.
- **REST** handles signup, login, token refresh, room list, message history, membership changes.
- **WebSockets** handle message fan-out and delivery acknowledgements. Presence, typing, and read receipts are out of scope ([ADR 0005](adr/0005-realtime-session.md)).

## Stack (decided)

| Layer | Choice | Notes |
| --- | --- | --- |
| API | **Django 6** + **DRF** | Existing project under `server/` |
| Real-time | **Django Channels** + **Redis** channel layer | Replace stub in `config/websocket.py`; `django-redis` already present |
| AuthN | **Username + password** → **JWT** (`djangorestframework-simplejwt`) | Access 15 minutes; refresh 7 days, rotated and blacklisted on logout |
| AuthZ | **Room membership** | No room id without membership check on every read/write |
| Primary DB | **PostgreSQL** | Messages and membership; migrations via Django |
| Cache / pub-sub | **Redis** | Channel layer; optional cache for hot room metadata |
| Frontend | **Next.js** (App Router) + **TypeScript** | New tree at `frontend/` |
| UI kit | **Tailwind CSS** + **shadcn/ui** | Accessible Radix primitives; easy to keep visually consistent |
| Client data | **TanStack Query** | REST caching, retries, pagination |
| Live client | **Native WebSocket** (+ small `lib/ws` helper) | Thin wrapper for reconnect and auth handshake |
| API schema | **drf-spectacular** | OpenAPI for client codegen optional later |
| Packaging (Python) | **uv** + `pyproject.toml` | Already in `server/` |
| Local / deploy | **Docker Compose** (cookiecutter layout) | Extend compose for Channels + frontend dev |

See [project-structure.md](project-structure.md) for directories and module boundaries.

## Logical components

### 1. Identity (`apps.users` → evolve)

- **User**: unique `username`, password hash (Argon2 via Django), no required email or phone.
- **JWT issuance**: login returns access + refresh; refresh endpoint rotates tokens per [security.md](security.md).
- **Migration note**: today’s cookiecutter stack uses django-allauth with mandatory email. Product registration **bypasses allauth** ([ADR 0006](adr/0006-identity-and-retention.md)).

### 2. Chat domain (new `apps.chat`)

| Submodule | Responsibility |
| --- | --- |
| `models` | `Room`, `RoomMember`, `Message` |
| `api` | ViewSets: rooms, messages, members |
| `services` | Create DM, add member, persist message, enforce caps |
| `consumers` | Channels consumer: subscribe per room, broadcast, ack |
| `permissions` | `IsRoomMember`, role checks for group admin actions |

### 3. Real-time gateway (`config.asgi` + Channels)

- Single ASGI entry: HTTP → Django; WebSocket → authenticated router → room consumers.
- **Auth**: client completes JWT validation before joining room groups (see [messaging.md](messaging.md)).
- **Scale-out**: Redis channel layer so multiple Uvicorn/Daphne workers see the same rooms.

### 4. Web app (`frontend/`)

- **Routes**: `/login`, `/register`, `/` → inbox, `/c/[roomId]` → conversation.
- **State**: TanStack Query for lists/history; WebSocket for incremental events.
- **No third-party analytics** in frontend dependencies by policy.

### 5. Ops (existing, trimmed over time)

- **Django Admin**: optional internal tool; same user table, staff flag.
- **Celery**: keep for future background work (attachment virus scan, exports); not required for MVP chat delivery.

## Trust boundaries

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant A as Django API
  participant W as WebSocket consumer
  participant D as PostgreSQL

  B->>N: Page load
  N->>A: POST /api/auth/login/
  A->>D: Verify username/password
  A-->>N: access + refresh JWT
  N->>W: Connect + auth handshake
  W->>W: Validate JWT
  B->>N: Send message
  N->>W: message.send (client_id)
  W->>D: Insert Message
  W-->>N: message.ack
  W-->>N: message.new (other members)
```

1. **Browser ↔ Next.js**: XSS is the main risk. Access JWT stays in memory. Refresh JWT is an `httpOnly` cookie set by a Next.js Route Handler ([ADR 0004](adr/0004-browser-token-storage.md)). Never use `localStorage` for tokens.
2. **Next.js ↔ Django**: HTTPS only in production; CORS restricted to frontend origin; rate limits on login and send.
3. **WebSocket**: treat like API — same user identity, room authorization on subscribe and on each send.
4. **Logs**: no message body in application logs; request IDs only.

## Data and privacy posture

- **Stored**: username, password hash, room metadata, message text (and later attachments), membership, timestamps.
- **Not stored by default**: email, phone, IP-based analytics, advertising ids, read receipts, typing indicators, “last seen”.
- **Retention (MVP)**: no message edit or delete, no room delete, no account erasure. Deactivation keeps message history ([ADR 0006](adr/0006-identity-and-retention.md)).

## Reliability patterns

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
  ASGI[ASGI workers Channels]
  PG[(PostgreSQL)]
  RD[(Redis)]

  LB --> FE
  LB --> ASGI
  ASGI --> PG
  ASGI --> RD
  FE --> LB
```

- Terminate TLS at Traefik/nginx (existing `server/compose/production`).
- Run ASGI with WebSocket support (Uvicorn workers + Channels).
- Next.js served separately or behind same proxy under `/` with `/api` and `/ws` to Django.

## Evolution from current repo

The repository already contains a **cookiecutter-django** backend at `server/` (DRF, Redis, Celery, stub WebSocket). Planned alignment work:

1. Add **Channels**, **simplejwt**, and **`apps.chat`**.
2. Switch product auth to **JWT username/password**; strip mandatory email from signup flows used by the API.
3. Scaffold **`frontend/`** Next.js app per [frontend.md](frontend.md).
4. Point humans at **`docs/getting-started.md`** instead of legacy template README flows.

## Architecture decision records

| ADR | Title |
| --- | --- |
| [0001](adr/0001-monorepo-and-stack.md) | Monorepo, Django + Next.js split |
| [0002](adr/0002-jwt-username-auth.md) | JWT, username-only identity |
| [0003](adr/0003-frontend-ui-stack.md) | Next.js App Router, shadcn/ui |
| [0004](adr/0004-browser-token-storage.md) | Access token in memory, refresh in httpOnly cookie |
| [0005](adr/0005-realtime-session.md) | One multiplexed WebSocket and send contract |
| [0006](adr/0006-identity-and-retention.md) | Username rules, JWT lifetimes, MVP retention |