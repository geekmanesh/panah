# Project structure

Monorepo layout for Panah. **`server/` is a NestJS modular monolith** ([ADR 0008](adr/0008-nestjs-ddd.md)): one process, identity as a module, `app.module.ts` as the composition root. **The Next.js UI lives in `client/`.** Root-level `docs/` and `AGENTS.md` apply to both.

## Repository tree

```
panah/
├── AGENTS.md
├── docs/
│   ├── adr/                  # 0001–0008
│   ├── architecture.md
│   ├── data-model.md
│   ├── client.md
│   ├── messaging.md
│   ├── project-overview.md
│   ├── project-structure.md
│   ├── security.md
│   ├── getting-started.md
│   └── roadmap.md
│
├── server/                   # NestJS API
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts     # composition root
│   │   ├── config/           # env and AppConfig
│   │   ├── health/
│   │   ├── shared/http/      # exception filter
│   │   └── identity/
│   │       ├── domain/           # User, Username, ports, errors
│   │       ├── application/      # register, login, refresh, logout
│   │       ├── infrastructure/   # TypeORM, Argon2, JWT
│   │       └── presentation/     # auth controller and JWT guard
│   ├── test/                 # HTTP tests
│   ├── docker-compose.yml    # Postgres
│   ├── .env.example
│   └── package.json
│
└── client/                   # Next.js web app
    └── src/
```

Chat will be `server/src/chat/` with the same four layers. It is not in the tree yet.

## Layer rules

| Layer | Path | Responsibility |
| --- | --- | --- |
| Domain | `identity/domain/` | `User` entity, `Username`, password policy, `UserRepository` port, domain errors |
| Application | `identity/application/` | Use cases and ports for hashing, JWT, and refresh-token storage |
| Infrastructure | `identity/infrastructure/` | `UserRecord`, `RefreshTokenRecord`, migration, Argon2id, `jsonwebtoken` |
| Presentation | `identity/presentation/` | Routes, validation, HTTP status codes |

Domain files do not import `@nestjs/*` or `typeorm`. Application files do not import infrastructure. `identity.module.ts` binds ports to implementations.

Other modules call **`GetActiveUser`**, which `IdentityModule` exports. They do not import `user.record.ts`.

## HTTP surface (identity)

| Method | Path | Auth |
| --- | --- | --- |
| `GET` | `/api/health/` | Public |
| `POST` | `/api/auth/register/` | Public |
| `POST` | `/api/auth/login/` | Public |
| `POST` | `/api/auth/refresh/` | Public (refresh token in body) |
| `POST` | `/api/auth/logout/` | Bearer access token |

Trailing slashes are accepted. The client proxies already send them.

## Client tree

The client layout is described in [client.md](client.md). Do not rename its auth helpers or `DJANGO_API_URL` as part of server work. That variable is the base URL of this API.

## Cross-cutting concerns

| Concern | Location |
| --- | --- |
| CORS | `CORS_ORIGIN` in `main.ts` (default `http://localhost:3000`) |
| Secrets | `server/.env`, never committed. Template: `server/.env.example` |
| Migrations | `identity/infrastructure/persistence/init-identity.migration.ts`, run on startup |
| i18n | English first |

## Naming conventions

| Entity | Convention |
| --- | --- |
| Modules | `identity`, `health`, later `chat` under `src/` |
| Domain types | `User`, `Username` |
| ORM records | `UserRecord`, table `users` |
| API routes | plural nouns (`/api/auth/`, later `/api/rooms/`) |
| WebSocket events | dot namespace (`message.new`) when the gateway exists |
| React components | PascalCase files in `client/src/components/` |

## Tests

| Area | Command |
| --- | --- |
| Domain and use cases | `npm test` from `server/` |
| HTTP auth | `npm run test:e2e` from `server/` (needs Postgres) |
| Typecheck | `npm run typecheck` from `server/` |
| Client | `npm run lint` from `client/` |

Security-sensitive tests first: auth, non-member room access (when chat exists), JWT expiry, refresh reuse.
