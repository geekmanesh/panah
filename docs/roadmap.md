# Roadmap

## Milestone 0 — Foundation (current)

**Goal:** Documented architecture, align backend scaffold with Panah direction, add frontend skeleton.

### Deliverables

- [x] Architecture, structure, security, messaging docs
- [ ] `apps.chat` Django app (models, migrations, admin optional)
- [ ] Django Channels + Redis channel layer wired in ASGI
- [ ] JWT auth (`simplejwt`) — register/login/refresh; username-only
- [ ] Remove product dependence on email verification for API users
- [ ] Scaffold `frontend/` (Next.js + shadcn + TanStack Query)
- [ ] Root `README.md` linking to `docs/getting-started.md`
- [ ] CI: `server` pytest + frontend lint/build

### Exit criteria

- Local dev: API health, WS auth handshake, one integration test for send message
- Frontend can login and load empty inbox against local API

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
- [ ] DRF Token auth default → JWT only
- [ ] allauth email-mandatory signup not used by API
- [ ] Replace `config/websocket.py` stub with Channels router