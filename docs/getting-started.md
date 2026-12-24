# Getting started

Panah is a **monorepo**: a NestJS modular monolith in `server/`, and a Next.js client in `client/`. The API today is identity, chat REST, and the chat WebSocket at `/ws/chat/` ([ADR 0008](adr/0008-nestjs-ddd.md)).

## Prerequisites

- **Node.js 22+**
- **Docker** + Compose for PostgreSQL
- **Node.js 20+** is enough for `client/` when you work on the UI

## Backend (`server/`)

### Database

```bash
cd server
docker compose up -d
```

Postgres listens on `localhost:5432` with user `panah`, password `panah`, database `panah`.

### Install and run

```bash
cd server
cp .env.example .env
npm install
npm run start:dev
```

The API listens on port **8000**. On startup, TypeORM runs the identity migrations (`users`, `refresh_tokens`, username and revoke-reason checks) unless `MIGRATIONS_RUN=false`. `synchronize` is off. `GET /api/health/` returns 200 only when PostgreSQL answers.

### Tests

```bash
cd server
npm test
npm run test:e2e
```

End-to-end tests need the Postgres from `docker compose`.

### Auth endpoints

Product users are created with **`POST /api/auth/register/`** (username + password). Login is **`POST /api/auth/login/`**. Both return `username`, `access`, and `refresh`. Refresh is **`POST /api/auth/refresh/`** with `{ "refresh" }` and rotates the refresh token. Logout is **`POST /api/auth/logout/`** with `Authorization: Bearer <access>` and `{ "refresh" }`. The current user is **`GET /api/users/me/`** with `Authorization: Bearer <access>` and returns `{ "username" }`. Health is **`GET /api/health/`** and checks the database. Chat routes live under **`/api/rooms/`** and require a bearer access token. Live delivery uses **`/ws/chat/`**.

A Bruno collection for these routes lives in [`bruno/`](../bruno/). Open that folder in Bruno, select the **local** environment (`http://localhost:8000`), and run **Register**. The request picks a unique username, then **Login** and **Register username taken** reuse it.

The Next.js app still proxies these paths. Its server env var is still `DJANGO_API_URL`. That name was left so the client integration did not change. Point it at this API (`http://localhost:8000`).

## Client (`client/`)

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

The server accepts that socket URL. The Next.js chat UI is not built yet. See [client.md](client.md) and [messaging.md](messaging.md).

## Documentation map

- [docs/README.md](README.md) — index
- [project-structure.md](project-structure.md) — where code belongs
- [AGENTS.md](../AGENTS.md) — agent rules
