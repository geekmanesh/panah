# Panah documentation

Private chat platform: Django API + Next.js UI, username/password JWT, minimal tracking.

## Start here

| Audience | Document |
| --- | --- |
| Everyone | [Project overview](project-overview.md) |
| Engineers | [Architecture](architecture.md) → [Project structure](project-structure.md) |
| Backend | [Data model](data-model.md), [Messaging](messaging.md), [Security](security.md) |
| Client | [Client guide](client.md) |
| Setup | [Getting started](getting-started.md) |
| Planning | [Roadmap](roadmap.md) |
| Agents | [AGENTS.md](../AGENTS.md) |

## Architecture decision records

| ADR | Title |
| --- | --- |
| [0001](adr/0001-monorepo-and-stack.md) | Monorepo, Django + Next.js |
| [0002](adr/0002-jwt-username-auth.md) | JWT, username-only |
| [0003](adr/0003-client-ui-stack.md) | Next.js, shadcn/ui |
| [0004](adr/0004-browser-token-storage.md) | Access token in memory, refresh in httpOnly cookie |
| [0005](adr/0005-realtime-session.md) | One WebSocket, send contract, limits |
| [0006](adr/0006-identity-and-retention.md) | Usernames, JWT lifetimes, MVP retention |
| [0007](adr/0007-modular-monolith.md) | Modular monolith server; UI tree is `client/` |

## Repository layout (short)

```
panah/
├── server/     # Django backend (exists)
├── client/     # Next.js app (after the API)
├── docs/       # This directory
└── AGENTS.md
```