# Getting started

Panah is a **monorepo**: a NestJS modular monolith in `server/`, and a Next.js client in `client/`. The API covers identity, chat REST, and the chat WebSocket at `/ws/chat/` ([ADR 0008](adr/0008-nestjs-ddd.md)).

The fastest local path is Docker Compose. Node.js is only required if you want to run the apps on the host.

## Prerequisites

- **Docker** + Compose
- Optional host development: **Node.js 22+** for `server/`, **Node.js 20+** for `client/`

## Run the stack

From the repository root:

```bash
docker compose up --build -d
```

That starts PostgreSQL, the API, and the Next.js client.

| Service | URL |
| --- | --- |
| Client | http://localhost:3000 |
| API | http://localhost:8000 |
| Health | http://localhost:8000/api/health/ |
| WebSocket | ws://localhost:8000/ws/chat/ |
| Postgres | localhost:5432 (`panah` / `panah`) |

Useful commands:

```bash
docker compose ps
docker compose logs -f
docker compose down
```

`make up`, `make down`, `make logs`, `make test`, and `make smoke` wrap the same Compose commands.

Local Compose uses `JWT_SECRET=local-dev-jwt-secret-at-least-32-chars` unless you copy [`.env.example`](../.env.example) to `.env` and change it. Do not use that default outside local development.

On startup the API runs migrations unless `MIGRATIONS_RUN=false`. `GET /api/health/` returns 200 only when PostgreSQL answers.

Stop any other Postgres already bound to port 5432, including `server/docker-compose.yml`, before starting this stack.

## Try it

Register two users in the browser at http://localhost:3000/register, then sign in at http://localhost:3000/login. Use **New** to open a direct chat or a group, then send messages in the conversation view. Live delivery uses the chat WebSocket; history loads over REST.

Or run the smoke check against the running API:

```bash
./scripts/smoke.sh
```

That registers two users, opens a direct room, sends a message, and reads history as the other member.

A Bruno collection for identity routes lives in [`bruno/`](../bruno/). Open that folder in Bruno, select the **local** environment (`http://localhost:8000`), and run **Register**.

## Tests

Server unit and end-to-end tests run in Docker against a separate Postgres so they do not wipe the app database:

```bash
docker compose --profile test run --rm --build test
```

## Host development (optional)

Use this when you want hot reload on the host.

### Database only

```bash
cd server
docker compose up -d
```

Postgres listens on `localhost:5432` with user `panah`, password `panah`, database `panah`.

### API

```bash
cd server
cp .env.example .env
npm install
npm run start:dev
```

The API listens on port **8000**. Host Node 20 cannot load Argon2; use Node 22.

```bash
cd server
npm test
npm run test:e2e
```

End-to-end tests need Postgres.

### Client

```bash
cd client
npm install
npm run dev
```

`client/.env.local` still uses the existing variable names:

```
DJANGO_API_URL=http://localhost:8000
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws/chat/
```

The Next.js auth proxies call `DJANGO_API_URL`. That name was left so the client integration did not change. Point it at this API.

## API surface

Product users are created with **`POST /api/auth/register/`** (username + password). Login is **`POST /api/auth/login/`**. Both return `username`, `access`, and `refresh`. Refresh is **`POST /api/auth/refresh/`** with `{ "refresh" }` and rotates the refresh token. Logout is **`POST /api/auth/logout/`** with `Authorization: Bearer <access>` and `{ "refresh" }`. The current user is **`GET /api/users/me/`** with `Authorization: Bearer <access>` and returns `{ "username" }`. Health is **`GET /api/health/`**. Chat routes live under **`/api/rooms/`** and require a bearer access token. Live delivery uses **`/ws/chat/`**.

## Documentation map

- [docs/README.md](README.md) — index
- [project-structure.md](project-structure.md) — where code belongs
- [AGENTS.md](../AGENTS.md) — agent rules
