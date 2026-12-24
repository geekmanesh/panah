# Messaging

How live and historical messages will flow between **Next.js**, the **NestJS REST API**, and a **NestJS WebSocket gateway**. Chat REST routes for rooms, membership, send, and history are implemented. The WebSocket gateway is not implemented yet. Paths below are the live REST contract and the planned socket contract.

## Channels

| Channel | Use |
| --- | --- |
| **WebSocket** | Real-time: new messages, acks, optional presence later |
| **REST** | Room list, member management, history, login; `POST` message uses the same idempotent send service when the socket is down |

## WebSocket endpoint

```
wss://<host>/ws/chat/
```

One connection per browser tab, multiplexing every room the user belongs to ([ADR 0005](adr/0005-realtime-session.md)). Do not open one socket per room.

## Connection lifecycle

1. Client opens WebSocket.
2. Client sends **auth** within **10 seconds** or the server closes with `4401`.
3. Server validates JWT, binds `scope["user"]`.
4. Server subscribes the connection to the channel group of **every room** the user belongs to. Membership changes update open connections.
5. Heartbeat: client `ping` / server `pong` every 30 seconds.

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

Idempotency scope is unique `(sender, client_id)` across rooms. `client_id` is a UUID.

If `message.send` repeats the same `client_id` from the same user in the same room:

- The send use case returns the **existing** message without a second insert.
- Other clients do not receive duplicate `message.new` once the gateway exists.

Reusing that `client_id` in a different room is rejected.

A successful send means the application accepted the message. It does not mean a recipient’s connection received `message.new`. Read state is not tracked in the MVP.

## Authorization

| Action | Check |
| --- | --- |
| `auth` | Valid JWT, user active |
| `message.send` | User in `RoomMember` for `room_id` |
| REST history, send fallback, membership changes | Same membership check in the chat application layer |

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

Enforce in the chat module (Redis counters or equivalent) when it is built. These are product limits, not suggestions.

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