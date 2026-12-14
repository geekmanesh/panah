# ADR 0005: One multiplexed WebSocket and a fixed send contract

## Status

Accepted — December 2026

## Context

Live chat can use one socket per room or one socket per browser tab. History, retries, and limits also needed fixed numbers instead of ranges (“8–16 KB”, “about 60 per minute”).

## Decision

- **One WebSocket per browser tab** at `wss://<host>/ws/chat/`. It carries every room the user belongs to. Do not open one socket per room.
- The client must send `auth` within **10 seconds** or the server closes with code `4401`.
- After `auth.ok`, the server **subscribes that connection to every room** the user is a member of. Later membership changes update those subscriptions on open connections.
- **PostgreSQL is the source of truth.** Redis only fans out `message.new`.
- **Idempotency**: unique `(sender, client_id)`. A retry returns the same message in `message.ack` and does not emit another `message.new`.
- **Ordering**: one monotonic `sequence` per room.
- **Gap fill**: `GET /api/rooms/{id}/messages/?after_sequence=` after reconnect. Scrollback uses `?before_sequence=`.
- **REST `POST` of a message** uses the same service and idempotency rules. It is the fallback when the socket is down, not a second product path.
- **Limits** (enforced on the server):
  - Message body: **8192** characters
  - Sends: **60** per user per minute
  - Rooms: **500** per user
- **Not in the product** unless a later ADR says otherwise: read receipts, typing indicators, last seen, push tracking.

## Consequences

- **Positive**: One connection is enough for a small team. Clients have one retry and one history shape.
- **Negative**: A busy user means one socket joins many Redis groups. Revisit lazy `room.join` only if that shows up in practice.
- **Follow-up**: Implement the envelope in [messaging.md](../messaging.md) without optional variants.
