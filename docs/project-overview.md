# Project overview

## What Panah is

**Panah** is a **chat platform** for **private 1:1** and **group** conversations. It is built for teams who want:

- **No email or phone number** required to register
- **Minimal data tracking** — no analytics-by-default, no contact harvesting
- **Fast, reliable messaging** — live delivery over WebSockets with PostgreSQL as the source of truth

The name suggests shelter (“panah”): a contained place to talk without unnecessary exposure.

## One-line intent

Self-hosted-style private messaging: sign up with a username, join rooms, send messages quickly—without tying identity to email or phone.

## Users

| User | Experience |
| --- | --- |
| **Team member** | Register, pick a username, DM or join groups, chat in the browser |
| **Group admin** | Create groups, add/remove members (within product rules) |
| **Operator / developer** | Run `server` + `frontend`, monitor health, use Django admin sparingly |

## Core user stories (MVP+)

1. As a user, I register with **username and password** only.
2. As a user, I log in and receive **JWT** credentials for the session.
3. As a user, I start a **direct chat** with another username.
4. As a user, I create a **group** and invite members by username.
5. As a user, I send and receive messages with **low latency** while online.
6. As a user, I see **history** when I open a room, including after reconnect.

## Non-goals (initial releases)

- Email/SMS verification or password reset via email (needs separate secure channel if ever added)
- Social login (Google, etc.)
- Public federation (Matrix, XMPP) — possible long-term ADR
- End-to-end encryption (server can read messages in MVP)
- Marketing site / server-rendered Django pages as product UI

## Privacy principles

1. **Collect less** — if a field is not required to deliver chat, do not store it.
2. **No silent tracking** — no third-party analytics SDKs in the web app.
3. **Transparent metadata** — membership and timestamps exist to run chat; do not repurpose for profiling.
4. **Fail closed** — if auth or membership is unclear, deny access.

## Glossary

| Term | Meaning |
| --- | --- |
| **Room** | A direct or group conversation container |
| **DM** | Direct message room with exactly two members |
| **Sequence** | Monotonic per-room message order |
| **client_id** | Client-generated id for idempotent sends |

## Related documents

| Doc | Content |
| --- | --- |
| [architecture.md](architecture.md) | System design and stack |
| [project-structure.md](project-structure.md) | Repo layout |
| [data-model.md](data-model.md) | Tables and relationships |
| [messaging.md](messaging.md) | WebSocket + REST behavior |
| [frontend.md](frontend.md) | Next.js UI stack |
| [security.md](security.md) | Auth and threat model |
| [roadmap.md](roadmap.md) | Milestones |