# Panah

Private chat for a small team: direct messages and groups, username and password only, no email or phone, minimal tracking.

The API is a NestJS modular monolith under `server/` ([ADR 0008](docs/adr/0008-nestjs-ddd.md)). The product UI is a Next.js app under `client/`. The API covers identity, chat REST, and the chat WebSocket. The Next.js chat UI is not built yet. The Next.js auth proxies are unchanged.

## Documentation

Start at [docs/README.md](docs/README.md).

| Need | Document |
| --- | --- |
| What this is | [Project overview](docs/project-overview.md) |
| How it is built | [Architecture](docs/architecture.md) |
| Run the backend | [Getting started](docs/getting-started.md) |
| What is decided | [ADRs](docs/README.md#architecture-decision-records) |
| What to build next | [Roadmap](docs/roadmap.md) |

Accepted choices live in `docs/adr/`. ADR 0008 replaces the Django backend. Do not reopen a decision without a new ADR.
