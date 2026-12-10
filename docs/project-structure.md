# Project structure

Monorepo layout for Panah. **Backend lives in `server/`** (existing). **Frontend will live in `frontend/`** (to be scaffolded). Root-level `docs/` and `AGENTS.md` apply to both.

## Repository tree (target)

```
panah/
├── AGENTS.md                 # Rules for coding agents
├── docs/                     # Product + engineering documentation
│   ├── adr/                  # Architecture decision records
│   ├── architecture.md
│   ├── data-model.md
│   ├── frontend.md
│   ├── messaging.md
│   ├── project-overview.md
│   ├── project-structure.md  # This file
│   ├── security.md
│   ├── getting-started.md
│   └── roadmap.md
│
├── server/                   # Django backend (API + WebSocket + admin)
│   ├── apps/
│   │   ├── users/            # User model, auth API, profile
│   │   ├── chat/             # NEW — rooms, messages, consumers
│   │   ├── contrib/          # Cookiecutter contrib (sites, etc.)
│   │   ├── static/           # Legacy static (admin); not product UI
│   │   └── templates/        # Legacy templates; deprecate for product
│   ├── config/
│   │   ├── settings/         # base, local, production, test
│   │   ├── urls.py           # HTTP routes
│   │   ├── asgi.py           # HTTP + WebSocket entry
│   │   ├── api_router.py     # DRF router
│   │   ├── websocket.py      # REPLACE — route to Channels
│   │   └── celery_app.py
│   ├── compose/              # Docker build contexts
│   ├── .envs/                # Env templates per environment
│   ├── .env.example
│   ├── manage.py
│   ├── pyproject.toml
│   ├── uv.lock
│   ├── tests/                # Repo-level tests (if any)
│   └── docker-compose.*.yml  # Local/prod stacks
│
└── frontend/                 # NEW — Next.js web app
    ├── src/
    │   ├── app/              # App Router pages and layouts
    │   ├── components/       # UI and feature components
    │   └── lib/              # API client, WebSocket, auth helpers
    ├── public/
    ├── package.json
    ├── tsconfig.json
    ├── next.config.ts
    ├── tailwind.config.ts
    └── components.json       # shadcn/ui config
```

Optional later:

- `panah/.github/workflows/` — CI for server + frontend
- `panah/Makefile` or `justfile` — wrapper commands at repo root

## Backend (`server/`)

### Settings modules

| File | Use |
| --- | --- |
| `config/settings/base.py` | Shared apps, middleware, DRF, JWT, Channels |
| `config/settings/local.py` | Debug, CORS for `localhost:3000`, console email off |
| `config/settings/production.py` | Secure cookies, HSTS, real Redis/Postgres |
| `config/settings/test.py` | Fast tests, in-memory channel layer optional |

### Django apps

#### `apps.users` (existing — adapt)

```
apps/users/
├── models.py           # User: username-centric AbstractUser
├── api/
│   ├── serializers.py
│   └── views.py        # → split auth (login/register/refresh) vs profile
├── admin.py
├── migrations/
└── tests/
```

**Target API surface** (prefix `/api/`):

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register/` | Username + password create |
| POST | `/api/auth/login/` | JWT pair |
| POST | `/api/auth/refresh/` | Rotate access |
| POST | `/api/auth/logout/` | Blacklist refresh (if enabled) |
| GET/PATCH | `/api/users/me/` | Current user |

Legacy server-rendered `users/urls.py` and allauth flows are **not** used by the Next.js client.

#### `apps.chat` (new)

```
apps/chat/
├── __init__.py
├── apps.py
├── models.py           # Room, RoomMember, Message
├── permissions.py      # IsRoomMember, IsGroupAdmin
├── selectors.py        # Query helpers (list rooms for user, history page)
├── services.py         # create_dm, send_message, add_member
├── api/
│   ├── serializers.py
│   ├── views.py        # ViewSets / APIViews
│   └── urls.py         # Optional; prefer central api_router
├── consumers.py        # RoomConsumer, connection auth
├── routing.py          # websocket_urlpatterns
├── signals.py          # Optional; keep thin
├── migrations/
└── tests/
    ├── test_api.py
    ├── test_services.py
    └── test_consumers.py
```

**Target REST surface**:

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/api/rooms/` | List / create group (DM via service) |
| GET/PATCH/DELETE | `/api/rooms/{id}/` | Metadata |
| GET/POST/DELETE | `/api/rooms/{id}/members/` | Membership |
| GET/POST | `/api/rooms/{id}/messages/` | History (cursor) / send (optional REST fallback) |

WebSocket: see [messaging.md](messaging.md).

### Config wiring

```
config/
├── api_router.py       # register users + chat viewsets
├── urls.py             # /api/, admin, drop public template pages over time
├── asgi.py             # ProtocolTypeRouter: http + websocket
└── routing.py          # may re-export apps.chat.routing
```

### Infrastructure folders (existing)

| Path | Role |
| --- | --- |
| `compose/local/django/` | Dev container start command — ensure ASGI + Channels |
| `compose/production/` | nginx, Traefik, postgres, redis, django |
| `.envs/.local/` | `DJANGO_*`, `POSTGRES_*`, `REDIS_*` |

### What to deprecate (product path)

- `apps/templates/pages/*` — marketing/home templates
- Sign-up flows that require **email verification**
- DRF **TokenAuthentication** as default (replace with JWT)
- `config/websocket.py` ping/pong stub

Keep until removed intentionally:

- Django **admin** for support
- **drf-spectacular** for API docs (restrict in production)

## Frontend (`frontend/`)

Detailed conventions: [frontend.md](frontend.md).

```
frontend/src/
├── app/
│   ├── layout.tsx              # Root layout, fonts, providers
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx          # Authenticated shell: sidebar + outlet
│   │   ├── page.tsx            # Room list / inbox
│   │   └── c/[roomId]/page.tsx # Single conversation
│   └── api/                    # Optional Route Handlers (BFF, refresh cookie)
├── components/
│   ├── ui/                     # shadcn primitives (Button, Input, ScrollArea)
│   ├── chat/
│   │   ├── message-list.tsx
│   │   ├── message-composer.tsx
│   │   ├── room-list.tsx
│   │   └── connection-status.tsx
│   └── layout/
│       ├── app-shell.tsx
│       └── auth-card.tsx
└── lib/
    ├── api/
    │   ├── client.ts           # fetch wrapper + base URL
    │   ├── auth.ts
    │   ├── rooms.ts
    │   └── messages.ts
    ├── ws/
    │   ├── client.ts           # connect, reconnect, heartbeat
    │   └── events.ts           # typed event map
    ├── auth/
    │   ├── session.ts          # access token in memory
    │   └── providers.tsx       # React context for auth + query client
    └── types/
        ├── api.ts              # align with OpenAPI / manual types
        └── ws.ts
```

**Environment variables** (`frontend/.env.local`):

| Variable | Example | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | REST base |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:8000/ws` | WebSocket base |

## Cross-cutting concerns

| Concern | Location |
| --- | --- |
| OpenAPI schema | `server` — `/api/schema/` |
| CORS | `django-cors-headers` — frontend origin only |
| i18n | English first; Django `locale/` exists if needed later |
| Secrets | `.envs/`, never committed; document in `getting-started.md` |

## Naming conventions

| Entity | Convention |
| --- | --- |
| Django apps | lowercase `chat`, `users` under `apps/` |
| API routes | kebab-case or plural nouns (`/api/rooms/`) |
| WebSocket events | snake_case with dot namespace (`message.new`) |
| React components | PascalCase files in `components/` |
| TypeScript modules | camelCase functions; `use*` hooks for React |

## Tests layout

| Area | Command (from `server/`) |
| --- | --- |
| Django | `uv run pytest` |
| Type check | `uv run mypy apps` |
| Frontend (when added) | `npm run test` / `npm run lint` from `frontend/` |

Security-sensitive tests first: auth, non-member room access, JWT expiry, WS auth failure.