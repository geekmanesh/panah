# Getting started

Panah is a **monorepo**: Django backend in `server/`, Next.js frontend in `frontend/` (scaffold when milestone 0 completes). This page focuses on what works today in `server/`.

## Prerequisites

- **Python 3.14** (see `server/.python-version`)
- **[uv](https://docs.astral.sh/uv/)** for Python deps
- **Docker** + Compose for Postgres/Redis (cookiecutter layout)
- **Node.js 20+** when working on `frontend/`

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

## Frontend (`frontend/`)

Not scaffolded yet. When added:

```bash
cd frontend
npm install
npm run dev
```

Set in `frontend/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws/chat/
```

See [frontend.md](frontend.md) for create-next-app steps.

## API exploration

With the server running and schema enabled:

- OpenAPI schema: `/api/schema/`
- Swagger UI (dev/admin): `/api/docs/`

## Documentation map

- [docs/README.md](README.md) — index
- [project-structure.md](project-structure.md) — where code belongs
- [AGENTS.md](../AGENTS.md) — agent rules