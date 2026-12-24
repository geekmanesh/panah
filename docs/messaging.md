# Messaging

How live and historical messages flow between **Next.js**, the **NestJS REST API**, and the **NestJS WebSocket gateway**. Chat REST routes, the WebSocket gateway, and the Next.js inbox and conversation view are implemented.

## Channels

| Channel | Use |
| --- | --- |
| **WebSocket** | Real-time: new messages, acks |
| **REST** | Room list, member management, history, login; `POST` message uses the same idempotent send service when the socket is down |

## WebSocket endpoint

```
wss://<host>/ws/chat/
```

Local development uses `ws://localhost:8000/ws/chat/`. One connection per browser tab multiplexes every room the user belongs to ([ADR 0005](adr/0005-realtime-session.md)). Do not open one socket per room. `/ws/chat` is accepted as well.

## Connection lifecycle

1. Client opens WebSocket.
2. Client sends **auth** within **10 seconds** or the server closes with `4401`.
3. Server validates the access JWT and that the user is active. A failed handshake sends `auth.error` and closes with `4401`.
4. After `auth.ok`, the connection may send `message.send` and `ping`. Membership is loaded from PostgreSQL on each send and on each fan-out. A later membership change takes effect on the next event; the client does not declare rooms.
5. Heartbeat: client `ping` / server `pong`. The documented client interval is 30 seconds.

A browser `Origin` that does not match `CORS_ORIGIN` is rejected. Frames larger than 16 KiB close the socket.

## JSON event envelope

All frames are JSON objects with:

| Field | Type | Description |
| --- | --- | --- |
| `type` | string | Event name (dot-separated) |
| `payload` | object | Type-specific body |
| `request_id` | string | Optional correlation id |

### Client → server

| type | Purpose |
| --- | --- |
| `auth` | `{ "access_token": "<jwt>" }` |
| `message.send` | `{ "room_id", "client_id", "body" }` |
| `ping` | `{}` |

### Server → client

| type | Purpose |
| --- | --- |
| `auth.ok` | `{ "username" }` |
| `auth.error` | `{ "code": "unauthorized", "message": "Unauthorized" }` |
| `message.ack` | `{ "client_id", "message_id", "sequence", "created_at" }` |
| `message.new` | `{ "id", "room_id", "sender", "sequence", "client_id", "body", "created_at" }` |
| `error` | `{ "code", "message" }` — generic text, no leak |
| `pong` | Heartbeat |

The sender receives `message.ack` and then `message.new`. Other current members receive `message.new` only.

## Send path (happy path)

```mermaid
sequenceDiagram
  participant C as Client
  participant W as Chat gateway
  participant S as SendMessage
  participant F as In-process fan-out
  participant D as PostgreSQL

  C->>W: message.send
  W->>W: AuthZ room member
  W->>S: execute(...)
  S->>D: INSERT message (idempotent on client_id)
  S-->>W: message row
  W->>C: message.ack
  W->>F: message.new to current members
  F->>C: message.new
```

One NestJS process fans out `message.new` in memory. PostgreSQL remains the source of truth. [ADR 0005](adr/0005-realtime-session.md) keeps Redis as the fan-out path when more than one API instance runs. REST `POST` of a new message uses the same send use case and the same fan-out. A duplicate REST or socket retry does not emit another `message.new`.

## Idempotency

Idempotency scope is unique `(sender, client_id)` across rooms. `client_id` is a UUID.

If `message.send` repeats the same `client_id` from the same user in the same room:

- The send use case returns the **existing** message without a second insert.
- The sender still receives `message.ack`.
- Members do not receive a second `message.new`.

Reusing that `client_id` in a different room is rejected.

A successful send means the application accepted the message. It does not mean a recipient’s connection received `message.new`. Read state is not tracked in the MVP.

## Authorization

| Action | Check |
| --- | --- |
| `auth` | Valid JWT, user active |
| `message.send` | User in `RoomMember` for `room_id` |
| `message.new` delivery | Recipient is a current member of that room |
| REST history, send fallback, membership changes | Same membership check in the chat application layer |

A missing room and a non-member both produce WebSocket `forbidden` with message `Room not found`.

## REST history (sync)

```
GET /api/rooms/{room_id}/messages/?after_sequence=123&limit=50
```

Response:

```json
{
  "results": [
    {
      "id": "uuid",
      "room_id": "uuid",
      "sender": { "username": "alice" },
      "sequence": 124,
      "body": "hello",
      "created_at": "2026-01-01T12:00:00Z"
    }
  ],
  "next_after_sequence": 124
}
```

After WebSocket reconnect, client passes last known `sequence` to fill gaps.

## Rate limits

| Limit | Value |
| --- | --- |
| Messages per user per minute | 60 |
| Max body length | 8192 characters |
| Max rooms per user | 500 |
| WS auth timeout | 10 s |
| WS frame size | 16 KiB |

These limits are enforced in the chat module with in-process counters. They reset on process restart and do not coordinate across instances.

## Error codes (WebSocket `error.code`)

| code | Meaning |
| --- | --- |
| `unauthorized` | Missing/invalid JWT |
| `forbidden` | Not a room member |
| `validation_error` | Bad payload |
| `rate_limited` | Too many sends |
| `server_error` | Opaque failure |

## Explicit non-features (minimal tracking)

Not implemented unless product explicitly opts in:

- Read receipts
- Typing indicators
- Message edit history analytics
- Push notification tracking pixels
