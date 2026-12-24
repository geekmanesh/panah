# Project structure

Monorepo layout for Panah. **`server/` is a NestJS modular monolith** ([ADR 0008](adr/0008-nestjs-ddd.md)): one process, identity as a module, `app.module.ts` as the composition root. **The Next.js UI lives in `client/`.** Root-level `docs/` and `AGENTS.md` apply to both.

## Repository tree

```
panah/
├── AGENTS.md
├── Makefile
├── docker-compose.yml        # local Postgres, API, client, and test profile
├── scripts/smoke.sh          # register, DM, send, history
├── docs/
│   ├── adr/                  # 0001–0010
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
│   │   ├── health/               # DB-aware GET /api/health/
│   │   ├── shared/http/      # exception filter, headers, auth rate limit
│   │   ├── identity/
│   │   │   ├── domain/           # User, Username, ports, errors
│   │   │   ├── application/      # register, login, refresh, logout
│   │   │   ├── infrastructure/   # TypeORM, Argon2, JWT
│   │   │   └── presentation/     # auth/users controllers, JWT guard, identity errors
│   │   └── chat/
│   │       ├── domain/           # Room, Message, ports, errors
│   │       ├── application/      # DM, group, membership, send, history
│   │       ├── infrastructure/   # TypeORM records, migration, send limiter, in-process fan-out
│   │       └── presentation/     # rooms and messages controllers, chat gateway
│   ├── test/                 # HTTP and WebSocket tests
│   ├── Dockerfile
│   ├── docker-compose.yml    # Postgres only, for host-side API work
│   ├── .env.example
│   └── package.json
│
├── bruno/                    # Bruno collection for identity HTTP
└── client/                   # Next.js web app
    ├── Dockerfile
    └── src/
```

Chat lives in `server/src/chat/` with the same four layers. `ChatModule` is mounted in `app.module.ts`. The WebSocket gateway listens at `/ws/chat/`.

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
| `GET` | `/api/users/me/` | Bearer access token |
| `GET` | `/api/rooms/` | Bearer access token |
| `POST` | `/api/rooms/direct/` | Bearer access token |
| `POST` | `/api/rooms/groups/` | Bearer access token |
| `POST` | `/api/rooms/{id}/members/` | Bearer access token |
| `DELETE` | `/api/rooms/{id}/members/{username}/` | Bearer access token |
| `GET` | `/api/rooms/{id}/messages/` | Bearer access token |
| `POST` | `/api/rooms/{id}/messages/` | Bearer access token |

Trailing slashes are accepted. The client proxies already send them. Chat routes require room membership. A missing room and a non-member both return 404.

The live socket is `GET /ws/chat/` (upgrade). It is outside the `/api` prefix. Auth is the first JSON frame, not a query token.

## Client tree

The client layout is described in [client.md](client.md). Do not rename its auth helpers or `DJANGO_API_URL` as part of server work. That variable is the base URL of this API.

## Cross-cutting concerns

| Concern | Location |
| --- | --- |
| CORS | `CORS_ORIGIN` (default `http://localhost:3000`) |
| Secrets | `server/.env` and root `.env`, never committed. Templates: `.env.example`, `server/.env.example` |
| Local stack | Root `docker-compose.yml` |
| Database pool | `POSTGRES_POOL_SIZE`, connection timeout, statement timeout |
| Migrations | identity persistence migrations, run on startup unless `MIGRATIONS_RUN=false` |
| Health | `GET /api/health/` runs `SELECT 1` |
| i18n | English first |

## Naming conventions

| Entity | Convention |
| --- | --- |
| Modules | `identity`, `health`, later `chat` under `src/` |
| Domain types | `User`, `Username` |
| ORM records | `UserRecord`, table `users` |
| API routes | plural nouns (`/api/auth/`, later `/api/rooms/`) |
| WebSocket events | dot namespace (`message.new`) |
| React components | PascalCase files in `client/src/components/` |

## Tests

| Area | Command |
| --- | --- |
| Domain and use cases | `npm test` from `server/` |
| HTTP and WebSocket | `npm run test:e2e` from `server/` (needs Postgres) |
| Typecheck | `npm run typecheck` from `server/` |
| Client | `npm run lint` from `client/` |

Security-sensitive tests first: auth, non-member room access, JWT expiry, refresh reuse, WebSocket auth timeout.
