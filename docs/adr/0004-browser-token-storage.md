# ADR 0004: Access token in memory, refresh in an httpOnly cookie

## Status

Accepted — December 2026

## Context

The Next.js client must call the API with a short-lived access JWT and renew it with a refresh JWT. The API is the NestJS server ([ADR 0008](0008-nestjs-ddd.md)). Storing both tokens in `localStorage` makes XSS able to steal a long-lived credential. [security.md](../security.md) already preferred memory for the access token and an httpOnly cookie for refresh, but left the final choice until implementation.

## Decision

- **Access JWT** lives only in **JavaScript memory** (module singleton or React context). It is never written to `localStorage`, `sessionStorage`, or a readable cookie.
- **Refresh JWT** is set as an **`httpOnly`**, **`Secure`**, **`SameSite=Lax`** cookie by a **Next.js Route Handler** that proxies the API refresh endpoint. Browser JavaScript cannot read it.
- Logout clears the cookie and asks the API to **revoke** the refresh token.
- The browser does **not** call the API refresh URL directly.

## Consequences

- **Positive**: An XSS bug cannot read the refresh token. Access tokens expire in 15 minutes (see [ADR 0006](0006-identity-and-retention.md)).
- **Negative**: Auth needs a small Route Handler in `client/` that proxies refresh. Cookie and CORS settings must stay aligned (`CSRF` if the cookie is used on same-site POSTs).
- **Rejected**: Both tokens in `localStorage`.
