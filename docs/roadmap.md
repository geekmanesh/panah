# Roadmap

## Milestone 0 — Foundation

**Goal:** Documented architecture and a NestJS identity API. The client skeleton stays; its auth proxies are unchanged.

### Deliverables

- [x] Architecture, structure, security, messaging, and data-model docs
- [x] ADRs 0001–0008 (0008 replaces the Django backend with NestJS, DDD, and layers)
- [x] Identity module: `User` entity, register, login, refresh, logout
- [x] PostgreSQL migration for `users` and `refresh_tokens`
- [x] Username-only JWT (access 15m, refresh 7d, rotation, revocation)
- [x] Scaffold `client/` (Next.js + shadcn + TanStack Query)
- [x] Root `README.md` linking to `docs/`
- [x] CI: server unit + e2e tests, client lint/build
- [x] Chat module (rooms, membership, messages)
- [x] WebSocket gateway for one API process
- [ ] Redis fan-out for multiple API instances

### Exit criteria

- Local dev: `GET /api/health/` and register/login against Postgres
- Client can still call the same auth paths (integration code not rewritten in the NestJS move)

## Milestone 1 — Core chat

- Chat module with the same four layers as identity
- DM creation by username
- Group create + invite members
- WebSocket `message.send` / `message.new` / `message.ack`
- REST history with cursor pagination
- Basic rate limits
- Tests: membership isolation, idempotent `client_id`

## Milestone 2 — Reliability and polish

- Reconnect + gap sync documented in client
- Connection status UI
- Message length and room limits enforced
- Production compose: NestJS + Next.js behind a TLS proxy
- Security pass: CORS, CSP, JWT rotation, no message logging

## Milestone 3 — Optional enhancements (explicit opt-in)

- Attachments (object storage ADR)
- E2E encryption (major ADR)
- Read receipts / typing (privacy ADR)
- Full-text search
