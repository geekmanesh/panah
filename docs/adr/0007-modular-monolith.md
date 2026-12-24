# ADR 0007: Modular monolith server and `client/` UI

## Status

Superseded for the server stack — December 2026

Supersedes the `frontend/` directory name in [ADR 0001](0001-monorepo-and-stack.md): the Next.js app lives at `client/`. The Django app layout in this ADR is superseded by [ADR 0008](0008-nestjs-ddd.md). One deployable, one PostgreSQL database, and module boundaries still stand. Redis returns with the chat module.

## Context

Panah is one product with two programs: a Django API (REST + WebSocket) and a Next.js UI. The API is still the active build. Splitting the API into network services would add deploy and auth boundaries before the domain needs them. The UI directory was named `frontend/`; the product name for that program is the client.

## Decision

The Django app table below records the previous module map. The current server layout is [ADR 0008](0008-nestjs-ddd.md). The `client/` directory decision in this ADR still applies.

### Server: modular monolith (historical)

`server/` is **one deployable**. One Django process, one PostgreSQL database, one Redis. Modules are Django apps. They do not call each other over HTTP.

| Module | Django app | Owns | Other modules may use |
| --- | --- | --- | --- |
| Identity | `apps.users` (app label stays `users`) | User, password, JWT issue | `apps.users.public` |
| Chat | `apps.chat` | Rooms, membership, messages, live delivery | `services` and `selectors` |
| Composition root | `config` | Settings, URL routing, ASGI | Imports module HTTP and WebSocket adapters only |

Rules:

- A module does not import another module’s `models` at runtime. Foreign keys to the user use `settings.AUTH_USER_MODEL`. The app label stays `users` so `AUTH_USER_MODEL` and migrations stay valid.
- Identity lookups from chat go through `apps.users.public` (today: `get_active_user`).
- `api/` and `consumers` are adapters. Only `config` wires them into URLs and ASGI.
- Modules do not import `config`.
- `apps.contrib` is cookiecutter scaffold, not a product module.
- Do not add a shared grab-bag app. A new product area is a new Django app with the same shape, registered in `config`.

### Client

The Next.js app lives at **`client/`**. Docs for it live at [client.md](../client.md). It is a separate deployable in the monorepo, not a module inside the server.

### Build order

Finish the **server API** (identity and chat modules) before product work in `client/`.

## Consequences

- **Positive**: One database transaction can create a room and its members. Module boundaries stay enforceable without operational overhead. The UI name matches how the API already talks about the browser (`client_id`).
- **Negative**: A bad import can still reach into another app. Review cross-module imports. Extracting a module into its own service later means replacing `public` calls with a network API.
- **Follow-up**: Keep new identity queries on `apps.users.public`. Leave `client/` feature work until the API for that slice exists.
