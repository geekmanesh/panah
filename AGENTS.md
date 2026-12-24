# AGENTS.md — Panah

Instructions for coding agents working in this repository.

## Project snapshot

| Field | Value |
| --- | --- |
| **Product** | Private chat (DM + groups), minimal tracking, no email/phone |
| **Backend** | NestJS modular monolith, DDD + layered architecture — `server/` |
| **Client** | Next.js App Router + shadcn/ui — `client/` |
| **Auth** | Username + password, **JWT** (access 15m, refresh 7d, rotated and revoked) |
| **Data** | PostgreSQL. Redis is reserved for multi-instance `message.new` fan-out |
| **Stance** | **Security-first** |

Canonical design: [`docs/architecture.md`](docs/architecture.md) and [`docs/project-structure.md`](docs/project-structure.md). Backend decision: [ADR 0008](docs/adr/0008-nestjs-ddd.md).

## Repository map

| Path | Purpose |
| --- | --- |
| `server/src/identity/` | Identity module. Other modules call `GetActiveUser`, not TypeORM records. Public session read is `GET /api/users/me/` |
| `server/src/chat/` | Chat rooms, membership, messages, REST, and `/ws/chat/` |
| `server/src/health/` | Public health check; succeeds only when PostgreSQL answers |
| `server/src/app.module.ts` | Composition root |
| `client/` | Next.js client per `docs/client.md`. Auth proxy paths and `DJANGO_API_URL` stay the same |
| `docker-compose.yml` | Local Postgres, API, client, and the `test` profile |
| `docs/` | Product and engineering truth |

Chat REST and the WebSocket gateway are mounted. Do not add chat inside the identity module. Every chat read and write still requires room membership.

## Security-first rules

1. **Secrets** — Never commit credentials; use `server/.env` (from `.env.example`) only.
2. **Chat AuthZ** — Every message and history query requires **room membership** once chat exists.
3. **JWT** — No logging tokens; short access TTL; document changes in `docs/security.md`.
4. **WebSocket** — Authenticate before any room traffic; WSS in production. Membership is loaded from the database on send and fan-out.
5. **Privacy** — No analytics SDKs; no message bodies in logs.
6. **Dependencies** — Justify new packages; pin versions.
7. **Failures** — Auth failures fail closed.

## Layer rules

Inside a NestJS module:

- **Domain** has no Nest, TypeORM, or HTTP imports.
- **Application** use cases depend on domain types and ports.
- **Infrastructure** implements ports (TypeORM, Argon2, JWT).
- **Presentation** maps HTTP to use cases.
- Cross-module reads go through an exported application query. Do not import another module’s `*.record.ts`.

## Implementation order (recommended)

Current work is the **server API**. Leave `client/` auth integration alone unless the human asks to change it ([ADR 0008](docs/adr/0008-nestjs-ddd.md)).

1. JWT register/login + `User` entity without email — done
2. Chat module: room, membership, message entities and use cases — done
3. REST room list + history — done
4. WebSocket gateway for `message.send` — done for one API process
5. Tests for non-member access and idempotent `client_id` — done
6. Client inbox + single room view, after that API exists

## Working conventions

- **Minimal diffs**; match existing `server/` TypeScript style.
- **Docs** — Update `docs/` when changing auth, WS protocol, or layout.
- **Commit after each completed feature.** Use Conventional Commits, split unrelated domains, and do not push unless the human asks.
- **Tests** — Add for auth and permission bugs before cosmetic UI. From `server/`: `npm test` and `npm run test:e2e`.

## Key documents

| Topic | Doc |
| --- | --- |
| Messaging protocol | `docs/messaging.md` |
| Schema | `docs/data-model.md` |
| UI | `docs/client.md` |
| Security | `docs/security.md` |
| Locked product choices | `docs/adr/` (0001–0008; backend stack is 0008) |
| Milestones | `docs/roadmap.md` |
