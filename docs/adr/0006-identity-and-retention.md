# ADR 0006: Username rules, JWT lifetimes, and MVP retention

## Status

Accepted — December 2026

## Context

[ADR 0002](0002-jwt-username-auth.md) chose username and JWT, but lifetimes, username shape, public ids, and deletion were still “recommended” or deferred. The existing `User` model is Django `AbstractUser` with an integer primary key and an optional `name` field.

## Decision

### Identity

- Usernames match **`^[a-z0-9_]{3,32}$`**, stored **lowercase**, unique.
- Registration is **username + password** only. The API does **not** collect email, phone, or display name.
- **Product registration does not use django-allauth.** Allauth stays off the API path and is removed from product settings during foundation work, not reconfigured around email.
- **User primary key** stays the existing integer `AbstractUser` id. Clients address people by **username**. Do not switch `User` to UUID.
- **`Room` and `Message` primary keys are UUIDs** and are the ids in URLs and events.
- Login failure text is always **“Invalid credentials”** (no username enumeration).
- Passwords use Django’s validators and **Argon2**.

### Tokens

- Access JWT lifetime: **15 minutes**.
- Refresh JWT lifetime: **7 days**, **rotated on every use**, **blacklisted on logout** (`token_blacklist` on).
- JWT claims: `user_id`, `exp`, `iat`, `jti`. No chat roles. Membership is loaded from the database.

### Direct rooms

- A direct room has exactly two members.
- At most one direct room per unordered pair, enforced with a unique `direct_key` (the two user ids in sorted order). Group rooms leave `direct_key` null.

### Retention in the MVP

- Users **cannot delete or edit** messages.
- Deactivating an account sets `is_active` false. Past messages **keep the sender**.
- **No room delete** and **no account erasure** in the MVP. Those need a later ADR.

## Consequences

- **Positive**: Matches the user table already in `server/`. Limits and ids are fixed before the first migration.
- **Negative**: Integer user ids exist in the database. Do not put them in logs or public URLs; use username and room/message UUIDs.
- **Follow-up**: Drop unused allauth signup from the product settings when JWT registration lands.
