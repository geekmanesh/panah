# ADR 0001: Monorepo with Django backend and Next.js client

## Status

Superseded in part — December 2026

The UI directory name in this ADR is superseded by [ADR 0007](0007-modular-monolith.md): the Next.js app lives at `client/`. The Django, DRF, and Channels backend in this ADR is superseded by [ADR 0008](0008-nestjs-ddd.md): `server/` is a NestJS modular monolith. The monorepo, Next.js client, and PostgreSQL choices still stand.

## Context

Panah needs a secure chat API with real-time delivery and a maintainable web UI. The repo already contains a cookiecutter-django project under `server/`. The team wants Python/Django for the API and a separate modern client.

## Decision

- Use a **monorepo** at repository root with:
  - `server/` — Django, DRF, Channels, PostgreSQL, Redis
  - `client/` — Next.js App Router (directory name set in [ADR 0007](0007-modular-monolith.md))
  - `docs/` — product and architecture documentation
- **Next.js is the sole product UI**; Django templates remain only for admin/legacy until removed.
- **PostgreSQL** for persistence; **Redis** for Channels layer and optional caching.

## Consequences

- **Positive**: Clear split of concerns; OpenAPI from DRF; independent client deploys.
- **Negative**: CORS, JWT, and WebSocket auth must be configured explicitly; two toolchains (uv + npm).
- **Follow-up**: Server module boundaries are [ADR 0007](0007-modular-monolith.md). Wire CORS to the client origin (`localhost:3000`) and document env vars in getting-started.