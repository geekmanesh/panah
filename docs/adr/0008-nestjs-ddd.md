# ADR 0008: NestJS backend with DDD and layered architecture

## Status

Accepted — December 2026

Supersedes the Django, DRF, Channels, Celery, django-allauth, and simplejwt choices in [ADR 0001](0001-monorepo-and-stack.md), [ADR 0002](0002-jwt-username-auth.md), and [ADR 0007](0007-modular-monolith.md).

Does not change the monorepo, the Next.js client, PostgreSQL, username rules, JWT lifetimes, browser token storage, or the realtime product contract in [ADR 0004](0004-browser-token-storage.md), [ADR 0005](0005-realtime-session.md), and [ADR 0006](0006-identity-and-retention.md).

## Context

Panah started as a cookiecutter-django API. The product is a small modular monolith: identity first, chat later, one database, one deployable. The backend is now NestJS. The client already calls `POST /api/auth/register/`, `/api/auth/login/`, `/api/auth/refresh/`, and `/api/auth/logout/`. That integration stays in place.

## Decision

`server/` is a **NestJS** modular monolith using **domain-driven design** and a **layered architecture**.

Each product module has four layers:

| Layer | Owns | May import |
| --- | --- | --- |
| **Domain** | Entities, value objects, repository ports, domain errors | Nothing outside the domain |
| **Application** | Use cases and ports (password hasher, token codec, refresh-token store) | Domain |
| **Infrastructure** | TypeORM records, Argon2id, JWT signing | Domain and application ports |
| **Presentation** | HTTP controllers, guards, status codes | Application and domain errors |

`src/app.module.ts` is the composition root. It wires PostgreSQL, migrations, and modules. Domain and application code do not import Nest HTTP, TypeORM, or `config`.

### Modules

| Module | Path | Owns now | Other modules may use |
| --- | --- | --- | --- |
| Identity | `src/identity/` | `User`, password, register, login, refresh, logout | `GetActiveUser` only |
| Health | `src/health/` | `GET /api/health/` | — |
| Chat | not created | Rooms, membership, messages, live delivery | Later, through identity’s public query |

A module does not import another module’s ORM records. There is no Django admin, allauth, Celery, or server-rendered UI.

### Identity slice

- `User` is a domain entity. The table is `users`: integer `id`, unique lowercase `username`, `password_hash`, `is_active`, `created_at`. No email, phone, or display name.
- Passwords are hashed with **Argon2id**.
- Access JWT **15 minutes**, refresh JWT **7 days**. Refresh tokens rotate on use and are revoked on logout (`refresh_tokens.revoked_at`).
- JWT claims: `user_id`, `exp`, `iat`, `jti`, and `token_use` (`access` or `refresh`) so the two tokens cannot be substituted.
- Login failures are always **“Invalid credentials”**.
- HTTP paths keep their trailing-slash form so the existing Next.js proxies do not change: `/api/auth/register/`, `/api/auth/login/`, `/api/auth/refresh/`, `/api/auth/logout/`, `/api/health/`.

### Data and realtime

- **PostgreSQL** is the only database in this slice. Schema changes ship as TypeORM migrations. `synchronize` stays off.
- **Redis** and the WebSocket gateway return with the chat module. The contract in [ADR 0005](0005-realtime-session.md) still applies when that module is built.

## Consequences

- **Positive**: One TypeScript toolchain on the server. Layer boundaries keep HTTP and SQL out of the domain. The client auth routes keep working against the same paths and JSON.
- **Negative**: Chat, Channels, and the previous Django schema are gone and must be rebuilt in NestJS. Two programs still mean two deploys (NestJS and Next.js).
- **Follow-up**: Add the chat module with the same four layers. Do not change `client/` auth proxies unless a later ADR changes the HTTP contract.
