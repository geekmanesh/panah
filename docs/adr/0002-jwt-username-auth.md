# ADR 0002: JWT authentication with username and password only

## Status

Accepted — December 2026

## Context

Panah must not require email or phone numbers. Users identify with **username + password**. The web client is a SPA/Next.js app calling Django over HTTPS and WSS.

The cookiecutter backend currently uses django-allauth with mandatory email verification and DRF token authentication.

## Decision

- Product authentication uses **`djangorestframework-simplejwt`**:
  - Short-lived **access** JWT for API and WebSocket handshake
  - **Refresh** JWT with rotation (and blacklist on logout when enabled)
- Registration and login APIs accept **username + password** only.
- Remove reliance on email verification for API-created users (migrate allauth settings or bypass allauth for API registration).
- **Authorization** for chat uses database membership checks, not JWT roles.

## Consequences

- **Positive**: Stateless API scaling; fits Next.js; aligns with privacy goals.
- **Negative**: Must handle XSS carefully (prefer memory + httpOnly refresh); token rotation complexity; migrate away from allauth-centric flows.
- **Security**: Rate-limit login; Argon2 password hashing; generic login errors if enumeration is a concern.