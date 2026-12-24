# Panah

Private chat for a small team: direct messages and groups, username and password only, no email or phone, minimal tracking.

The API is a NestJS modular monolith under `server/` ([ADR 0008](docs/adr/0008-nestjs-ddd.md)). The product UI is a Next.js app under `client/`. The API covers identity, chat REST, and the chat WebSocket. The Next.js app includes login, inbox, and live conversations. The Next.js auth proxies keep the same paths and cookie contract.

## Run locally

```bash
docker compose up --build -d
```

Then open http://localhost:3000. The API is at http://localhost:8000. See [docs/getting-started.md](docs/getting-started.md) for tests, smoke checks, and host-side development.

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
