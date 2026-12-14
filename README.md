# Panah

Private chat for a small team: direct messages and groups, username and password only, no email or phone, minimal tracking.

The API is a Django modular monolith under `server/`. The product UI is a Next.js app under `client/`. Current work is the API; client features follow. Django template pages in `server/` are leftover scaffold, not the product. See [ADR 0007](docs/adr/0007-modular-monolith.md).

## Documentation

Start at [docs/README.md](docs/README.md).

| Need | Document |
| --- | --- |
| What this is | [Project overview](docs/project-overview.md) |
| How it is built | [Architecture](docs/architecture.md) |
| Run the backend | [Getting started](docs/getting-started.md) |
| What is decided | [ADRs](docs/README.md#architecture-decision-records) |
| What to build next | [Roadmap](docs/roadmap.md) |

Accepted choices live in `docs/adr/0001` through `docs/adr/0007` (stack, JWT, UI, token storage, realtime contract, identity and retention, modular monolith). Do not reopen those without a new ADR.
