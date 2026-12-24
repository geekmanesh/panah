# ADR 0006: Username rules, JWT lifetimes, and MVP retention

## Status

Accepted — December 2026

## Context

[ADR 0002](0002-jwt-username-auth.md) chose username and JWT, but lifetimes, username shape, public ids, and deletion were still “recommended” or deferred. [ADR 0008](0008-nestjs-ddd.md) implements identity in NestJS. The user primary key stays an integer.

## Decision

### Identity

- Usernames match **`^[a-z0-9-]{3,32}$`**, stored **lowercase**, unique. Letters, digits, and hyphen only.
- Registration is **username + password** only. The API does **not** collect email, phone, or display name.
- **Product registration is username + password on the NestJS identity module.** The API does not collect email.
- **User primary key** is an integer identity column. Clients address people by **username**. Do not switch `User` to UUID.
- **`Room` and `Message` primary keys are UUIDs** and are the ids in URLs and events.
- Login failure text is always **“Invalid credentials”** (no username enumeration).
- Passwords: at least 8 and at most 128 characters, not entirely numeric, not a common password, not similar to the username. Hashed with **Argon2id**.

### Tokens

- Access JWT lifetime: **15 minutes**.
- Refresh JWT lifetime: **7 days**, **rotated on every use**, revoked on logout (`refresh_tokens.revoked_at`). Reuse of a rotated token is handled in [ADR 0010](0010-session-reuse-and-auth-abuse.md).
- JWT claims: `user_id`, `exp`, `iat`, `jti`, and `token_use` (`access` or `refresh`). No chat roles. Membership is loaded from the database.

### Direct rooms

- A direct room has exactly two members.
- At most one direct room per unordered pair, enforced with a unique `direct_key` (the two user ids in sorted order). Group rooms leave `direct_key` null.

### Retention in the MVP

- Users **cannot delete or edit** messages.
- Deactivating an account sets `is_active` false. Past messages **keep the sender**.
- **No room delete** and **no account erasure** in the MVP. Those need a later ADR.

## Consequences

- **Positive**: Integer user ids and username rules stay stable across the NestJS identity table.
- **Negative**: Integer user ids exist in the database. Do not put them in logs or public URLs; use username and room/message UUIDs.
- **Follow-up**: Chat tables are not created yet. Add them in the chat module without changing the user primary key. Identity tables enforce the username pattern and refresh-token revoke reasons in PostgreSQL.
