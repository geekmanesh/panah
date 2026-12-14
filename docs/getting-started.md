# Getting started

Panah is a **monorepo**: a Django modular monolith in `server/`, and a Next.js client in `client/`. Current work is the API ([ADR 0007](adr/0007-modular-monolith.md)). This page focuses on `server/`.

## Prerequisites

- **Python 3.14** (see `server/.python-version`)
- **[uv](https://docs.astral.sh/uv/)** for Python deps
- **Docker** + Compose for Postgres/Redis (cookiecutter layout)
- **Node.js 20+** when working on `client/`

## Backend (`server/`)

### Install and run with Docker (recommended)

From `server/`:

```bash
cd server
# Copy/env: see cookiecutter .envs under .envs/.local/
docker compose -f docker-compose.local.yml up
```

Adjust compose file name if your tree uses a different convention (`local.yml`, etc.).

### Install and run on host

```bash
cd server
uv sync
uv run python manage.py migrate
uv run python manage.py runserver
```

For **WebSockets + Channels** (target state), use ASGI:

```bash
uv run uvicorn config.asgi:application --host 0.0.0.0 --port 8000 --reload
```

Ensure Redis is running and `CHANNEL_LAYERS` is configured (see [architecture.md](architecture.md)).

### Tests

```bash
cd server
uv run pytest
uv run mypy apps
```

### Create a superuser

```bash
cd server
uv run python manage.py createsuperuser
```

Product users are created with **`POST /api/auth/register/`** (username + password). Login is **`POST /api/auth/login/`**. Both return a JWT pair. Refresh is **`POST /api/auth/refresh/`**. The Next.js app stores the refresh token in an httpOnly cookie.

## Client (`client/`)

The Next.js app is already in `client/`. Product screens wait on the API. To run the shell:

```bash
cd client
npm install
npm run dev
```

Set in `client/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws/chat/
```

See [client.md](client.md).

## API exploration

With the server running and schema enabled:

- OpenAPI schema: `/api/schema/`
- Swagger UI (dev/admin): `/api/docs/`

## Documentation map

- [docs/README.md](README.md) — index
- [project-structure.md](project-structure.md) — where code belongs
- [AGENTS.md](../AGENTS.md) — agent rules