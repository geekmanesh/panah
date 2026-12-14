# Panah

Private chat for a small team: direct messages and groups, username and password only, no email or phone, minimal tracking.

The backend is Django under `server/`. The product UI will be a Next.js app under `frontend/` (not scaffolded yet). Django template pages in `server/` are leftover scaffold, not the product.

## Documentation

Start at [docs/README.md](docs/README.md).

| Need | Document |
| --- | --- |
| What this is | [Project overview](docs/project-overview.md) |
| How it is built | [Architecture](docs/architecture.md) |
| Run the backend | [Getting started](docs/getting-started.md) |
| What is decided | [ADRs](docs/README.md#architecture-decision-records) |
| What to build next | [Roadmap](docs/roadmap.md) |

Accepted choices live in `docs/adr/0001` through `docs/adr/0006` (stack, JWT, UI, token storage, realtime contract, identity and retention). Do not reopen those without a new ADR.
