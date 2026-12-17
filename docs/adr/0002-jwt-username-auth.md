# ADR 0002: JWT authentication with username and password only

## Status

Accepted for the product rule — December 2026. The `djangorestframework-simplejwt` implementation is superseded by [ADR 0008](0008-nestjs-ddd.md). Username + password and access/refresh JWTs remain the decision.

## Context

Panah must not require email or phone numbers. Users identify with **username + password**. The web client is a SPA/Next.js app calling Django over HTTPS and WSS.

The cookiecutter backend currently uses django-allauth with mandatory email verification and DRF token authentication.

## Decision

The library named below is historical. The current signer is the NestJS identity module in [ADR 0008](0008-nestjs-ddd.md). The token rules still apply.

- Product authentication uses a short-lived access JWT and a refresh JWT:
  - Short-lived **access** JWT for API and WebSocket handshake
  - **Refresh** JWT with rotation (and blacklist on logout when enabled)
- Registration and login APIs accept **username + password** only.
- Remove reliance on email verification for API-created users (migrate allauth settings or bypass allauth for API registration).
- **Authorization** for chat uses database membership checks, not JWT roles.

## Consequences

- **Positive**: Stateless API scaling; fits Next.js; aligns with privacy goals.
- **Negative**: Token rotation and blacklist add moving parts; product auth must leave allauth.
- **Follow-up**: Lifetimes, username rules, and retention are fixed in [ADR 0006](0006-identity-and-retention.md). Browser storage is fixed in [ADR 0004](0004-browser-token-storage.md).