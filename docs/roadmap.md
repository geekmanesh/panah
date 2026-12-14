# Roadmap

## Milestone 0 — Foundation (current)

**Goal:** Documented architecture, align the server modular monolith with Panah, keep the client skeleton until the API is ready.

### Deliverables

- [x] Architecture, structure, security, messaging docs
- [x] ADRs 0001–0007 (stack, JWT, UI, token storage, realtime contract, identity and retention, modular monolith)
- [x] `apps.chat` Django app (models, migrations, admin optional)
- [x] Django Channels + Redis channel layer wired in ASGI
- [x] JWT auth (`simplejwt`) — register/login/refresh; username-only
- [x] Remove product dependence on email verification for API users
- [x] Scaffold `client/` (Next.js + shadcn + TanStack Query)
- [x] Root `README.md` linking to `docs/`
- [x] CI: `server` pytest + client lint/build

### Exit criteria

- Local dev: API health, WS auth handshake, one integration test for send message
- Client can login and load an empty inbox against the local API (after the API slice)

## Milestone 1 — Core chat

- DM creation by username
- Group create + invite members
- WebSocket `message.send` / `message.new` / `message.ack`
- REST history with cursor pagination
- Basic rate limits
- Tests: membership isolation, idempotent client_id

## Milestone 2 — Reliability and polish

- Reconnect + gap sync documented in client
- Connection status UI
- Message length and room limits enforced
- Production compose: ASGI + Next standalone behind proxy
- Security pass: CORS, CSP, JWT rotation, no message logging

## Milestone 3 — Optional enhancements (explicit opt-in)

- Attachments (object storage ADR)
- E2E encryption (major ADR)
- Read receipts / typing (privacy ADR)
- Full-text search

## Legacy scaffold cleanup (ongoing)

Track removal separately from features:

- [ ] Django template home/about pages from user journey
- [x] DRF Token auth default → JWT only
- [ ] allauth email-mandatory signup not used by API
- [x] Replace `config/websocket.py` stub with Channels router