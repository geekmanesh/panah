# ADR 0001: Monorepo with Django backend and Next.js frontend

## Status

Accepted — December 2026

## Context

Panah needs a secure chat API with real-time delivery and a maintainable web UI. The repo already contains a cookiecutter-django project under `server/`. The team wants Python/Django for backend and a separate modern frontend.

## Decision

- Use a **monorepo** at repository root with:
  - `server/` — Django, DRF, Channels, PostgreSQL, Redis
  - `frontend/` — Next.js App Router (to be created)
  - `docs/` — product and architecture documentation
- **Next.js is the sole product UI**; Django templates remain only for admin/legacy until removed.
- **PostgreSQL** for persistence; **Redis** for Channels layer and optional caching.

## Consequences

- **Positive**: Clear split of concerns; OpenAPI from DRF; independent frontend deploys.
- **Negative**: CORS, JWT, and WebSocket auth must be configured explicitly; two toolchains (uv + npm).
- **Follow-up**: Scaffold `frontend/`, wire CORS to `localhost:3000`, document env vars in getting-started.