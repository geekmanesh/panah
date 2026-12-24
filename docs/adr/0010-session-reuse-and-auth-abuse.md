# ADR 0010: Refresh-token reuse detection and auth abuse controls

## Status

Accepted — December 2026

## Context

Identity already rotates refresh tokens and revokes them on logout ([ADR 0006](0006-identity-and-retention.md), [ADR 0008](0008-nestjs-ddd.md)). A stolen refresh token could still be rotated by an attacker while the victim’s later refresh only failed for that one token. Login and register also had no throttle, and access-token checks did not confirm the user was still active.

## Problem

Rotation without reuse detection does not contain refresh-token theft. Unthrottled login and register invite credential stuffing and account spam. An access token for a deactivated user must fail closed.

## Considered alternatives

1. **Reject a reused refresh token and leave other sessions alone.** Rejected: the attacker who rotated first keeps a live session.
2. **Revoke every refresh token for the user on any revoked-token presentation, including logout.** Rejected: logout is per session; a stale tab retry should not sign out other devices.
3. **Revoke the user’s refresh-token family only when a rotated token is presented again.** Chosen.
4. **Add Redis or `@nestjs/throttler` for rate limits.** Rejected for now: one NestJS process can hold an in-memory counter for a small team. Revisit if the API runs as multiple instances.

## Decision

- Each refresh-token row records `revoke_reason`: `rotated`, `logout`, `inactive`, or `reuse`.
- Successful refresh marks the presented token `rotated` and issues a new token.
- If a token already marked `rotated` or `reuse` is presented again, revoke every still-active refresh token for that user with reason `reuse`, then return **Invalid credentials**.
- Logout marks only the presented token `logout`. Presenting that token again returns **Invalid credentials** and does not revoke other sessions.
- Access-token guards load the user and reject missing or inactive accounts.
- `POST /api/auth/login/` and `POST /api/auth/register/` are rate-limited per client IP in process memory: 20 login attempts per 15 minutes, 10 registrations per hour. Excess requests return HTTP 429 `{ "detail": "Too many requests" }`.
- Login always runs a password verify, including unknown users, so missing accounts are not cheaper to probe.
- JSON bodies are limited to 16 KiB. JWTs are signed and verified as HS256 only.
- `GET /api/users/me/` returns `{ "username" }` for the authenticated active user. The integer id stays off the public API.

The Next.js refresh Route Handler serializes concurrent refreshes that present the same cookie, and the browser refresh helper is single-flight, so two tabs do not look like token theft.

## Reasons

- Family revocation on rotation reuse is the standard containment for refresh-token theft.
- Distinguishing logout from rotation avoids punishing other devices.
- In-memory limits match the current single-process deploy and add no dependency.

## Consequences

- **Positive**: Stolen rotated refresh tokens burn the session family. Inactive users cannot use leftover access tokens. Login timing leaks less.
- **Negative**: In-memory limits reset on process restart and do not coordinate across instances. A stolen access token still works until expiry (at most 15 minutes) unless the user is deactivated.
- **Security implications**: Reuse detection is fail-closed. Rate-limit responses stay generic. `/me` returns only the public username.
- **Operational implications**: Multi-instance API deploy needs a shared limiter before relying on these caps. Production still needs TLS at the proxy.

## Follow-up

When chat lands, apply the same fail-closed membership checks. Move rate-limit state out of process memory before running more than one API instance.
