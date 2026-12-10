# Messaging

How live and historical messages flow between **Next.js**, **Django REST**, and **Django Channels**.

## Channels

| Channel | Use |
| --- | --- |
| **WebSocket** | Real-time: new messages, acks, optional presence later |
| **REST** | Room list, member management, history, login; fallback send if WS down |

## WebSocket endpoint

```
wss://<host>/ws/chat/
```

Single connection per browser session, multiplexing all rooms the user joined (recommended for MVP).

Alternative (heavier): one socket per room — simpler consumer, more connections.

## Connection lifecycle

1. Client opens WebSocket.
2. Client sends **auth** frame within timeout (e.g. 10s) or server closes with `4401`.
3. Server validates JWT, binds `scope["user"]`.
4. Server auto-subscribes client to channel groups for all rooms user is a member of (or lazy-subscribe on first `room.join`).
5. Heartbeat: client `ping` / server `pong` every 30s (or use WS protocol ping).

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
| `room.join` | `{ "room_id" }` — if lazy subscription |
| `ping` | `{}` |

### Server → client

| type | Purpose |
| --- | --- |
| `auth.ok` / `auth.error` | Handshake result |
| `message.ack` | `{ "client_id", "message_id", "sequence", "created_at" }` |
| `message.new` | Full message for room members |
| `error` | `{ "code", "message" }` — generic text, no leak |
| `pong` | Heartbeat |

## Send path (happy path)

```mermaid
sequenceDiagram
  participant C as Client
  participant W as RoomConsumer
  participant S as chat.services
  participant R as Redis group
  participant D as PostgreSQL

  C->>W: message.send
  W->>W: AuthZ room member
  W->>S: send_message(...)
  S->>D: INSERT message (idempotent on client_id)
  S-->>W: message row
  W->>C: message.ack
  W->>R: group_send message.new
  R->>W: fan-out to members
  W->>C: message.new
```

## Idempotency

If `message.send` repeats the same `client_id` from the same user:

- Server returns the **existing** message in `message.ack` without duplicate insert.
- Other clients do not receive duplicate `message.new`.

## Authorization

| Action | Check |
| --- | --- |
| `auth` | Valid JWT, user active |
| `message.send` | User in `RoomMember` for `room_id` |
| `room.join` | User is member |
| REST history | Same membership via DRF permission |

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
      "sender": { "id": "uuid", "username": "alice" },
      "sequence": 124,
      "body": "hello",
      "created_at": "2026-01-01T12:00:00Z"
    }
  ],
  "next_after_sequence": 124
}
```

After WebSocket reconnect, client passes last known `sequence` to fill gaps.

## Rate limits (recommended defaults)

| Limit | Value |
| --- | --- |
| Messages per user per minute | 60 (tunable) |
| Max body length | 8192 chars |
| Max rooms per user | 500 |
| WS auth timeout | 10 s |

Implement with Django ratelimit or Redis counters in `apps.chat`.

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