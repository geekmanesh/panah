# AGENTS.md — Panah

Instructions for coding agents working in this repository.

## Project snapshot

| Field | Value |
| --- | --- |
| **Product** | Private chat (DM + groups), minimal tracking, no email/phone |
| **Backend** | Django 6 modular monolith (DRF + Channels) — `server/` |
| **Client** | Next.js App Router + shadcn/ui — `client/` (after the API) |
| **Auth** | Username + password, **JWT** (simplejwt) |
| **Data** | PostgreSQL + Redis (channel layer) |
| **Stance** | **Security-first** |

Canonical design: [`docs/architecture.md`](docs/architecture.md) and [`docs/project-structure.md`](docs/project-structure.md).

## Repository map

| Path | Purpose |
| --- | --- |
| `server/apps/users/` | Identity module. Other modules call `public.py`, not `models` |
| `server/apps/chat/` | Chat module: rooms, messages, WebSocket consumers |
| `server/config/` | Composition root: settings, URLs, ASGI, API router |
| `client/` | Next.js client per `docs/client.md` — after the API |
| `docs/` | Product and engineering truth |

Legacy cookiecutter **Django templates** and **allauth email flows** are not the Panah product path.

## Security-first rules

1. **Secrets** — Never commit credentials; use `.envs/` and env templates only.
2. **Chat AuthZ** — Every message and history query requires **room membership**.
3. **JWT** — No logging tokens; short access TTL; document changes in `docs/security.md`.
4. **WebSocket** — Authenticate before joining groups; WSS in production.
5. **Privacy** — No analytics SDKs; no message bodies in logs.
6. **Dependencies** — Justify new packages; pin versions.
7. **Failures** — Auth failures fail closed.

## Implementation order (recommended)

Current work is the **server API**. The client comes after the API for that slice exists ([ADR 0007](docs/adr/0007-modular-monolith.md)).

1. JWT register/login + user model without required email (API)
2. `apps.chat` models and migrations
3. Channels + Redis + room consumer + `message.send` path
4. REST room list + history
5. Tests for non-member access and idempotent `client_id`
6. `client/` auth + inbox + single room view

## Working conventions

- **Minimal diffs**; match existing `server/` style (ruff, pytest, uv).
- **Docs** — Update `docs/` when changing auth, WS protocol, or layout.
- **Do not commit or push** unless the human asks.
- **Tests** — Add for auth and permission bugs before cosmetic UI.

## Key documents

| Topic | Doc |
| --- | --- |
| Messaging protocol | `docs/messaging.md` |
| Schema | `docs/data-model.md` |
| UI | `docs/client.md` |
| Security | `docs/security.md` |
| Locked product choices | `docs/adr/` (0001–0007) |
| Milestones | `docs/roadmap.md` |