# Security

Panah is a chat product in a **privacy-sensitive** space. Security and authorization are part of the feature set, not an afterthought.

This document describes **implemented** identity controls, chat REST authorization, and the WebSocket handshake.

## Identity and access (decided)

| Topic | Decision |
| --- | --- |
| **Authentication** | Username + password only (no email, no phone, no social login for product) |
| **Token model** | **JWT** signed in the NestJS identity module ([ADR 0008](adr/0008-nestjs-ddd.md)) |
| **Access token** | **15 minutes**; sent as `Authorization: Bearer`; memory only ([ADR 0004](adr/0004-browser-token-storage.md)) |
| **Refresh token** | **7 days**; rotated on every use; revoked on logout (`refresh_tokens.revoked_at`) |
| **Reuse detection** | Presenting a **rotated** refresh token revokes that user’s remaining refresh tokens ([ADR 0010](adr/0010-session-reuse-and-auth-abuse.md)) |
| **Password storage** | **Argon2id** (library defaults: 64 MiB memory, time cost 3, parallelism 4) |
| **Authorization** | **Room membership** on every chat read and write; missing rooms and non-members share one denial |
| **MFA** | Not in MVP |
| **Admin** | No staff UI in this slice |

### Registration and login rules

- Usernames: `^[a-z0-9-]{3,32}$`, stored lowercase, unique ([ADR 0006](adr/0006-identity-and-retention.md)). Letters, digits, and hyphen only.
- Passwords: length 8–128, not entirely numeric, not a common password, not similar to the username, Argon2id.
- No email verification. Registration collects username and password only.
- Login failure text is always “Invalid credentials”.
- Login always verifies a password hash, including unknown users.
- `POST /api/auth/login/` and `POST /api/auth/register/` are rate-limited per client IP ([ADR 0010](adr/0010-session-reuse-and-auth-abuse.md)).

### JWT claims (minimal)

Include only what the client needs:

- `user_id`
- `exp`, `iat`, `jti`
- `token_use`: `access` or `refresh` (the two tokens are not interchangeable)

Tokens are signed and verified as **HS256** only. Do **not** embed roles in JWT for chat; load membership from DB per request/consumer.

Access-token guards reject missing or inactive users. `GET /api/users/me/` returns `{ "username" }` only.

### Session lifecycle

1. Register or login issues an access JWT and a refresh JWT. The refresh `jti` is stored.
2. Refresh verifies the JWT, requires an unrevoked unexpired row, marks that row `rotated`, and issues a new pair.
3. Reuse of a rotated refresh token revokes every remaining refresh token for that user.
4. Logout requires a valid access token and a matching refresh token, then marks that refresh token `logout`.
5. A deactivated user (`is_active` false) cannot log in, refresh, or call authenticated routes.

A stolen access token remains usable until it expires, unless the account is deactivated.

### WebSocket authentication

1. The client must send `auth` with an access JWT within 10 seconds, or the server closes with `4401`.
2. The gateway verifies HS256, expiry, `token_use=access`, and that the user is active.
3. Failure sends `auth.error` and closes with `4401`. Unauthenticated sockets cannot send or receive room events.
4. A browser `Origin` that does not match `CORS_ORIGIN` is rejected.
5. Membership is loaded from PostgreSQL on each `message.send` and on each `message.new` delivery. The client does not declare rooms.
6. Do not log token strings or message bodies.

Preferred transport: **WSS** behind TLS-terminated proxy.

## Threat model

See [ADR 0009](adr/0009-encryption-and-threat-model.md) for who can read which asset.

### Assets

- Password hashes and refresh-token ids
- Future message plaintext in PostgreSQL
- JWT signing key (`JWT_SECRET`)
- Room membership (who talks to whom — metadata sensitive)

### Trust boundaries

1. Browser ↔ Next.js: XSS can steal the in-memory access token. The refresh token stays in an `httpOnly` cookie.
2. Next.js ↔ API: production HTTPS; CORS limited to the client origin.
3. API ↔ PostgreSQL: the API and DB administrators can read stored secrets and future messages.
4. Operator / host: backups and disk access are sensitive.

### Adversaries

- Network attackers (MITM) — mitigated with TLS in production
- Authenticated users seeking other users’ rooms or history — membership checks in chat use cases
- Automated credential stuffing — login/register rate limits; generic login errors
- XSS stealing tokens from the browser — memory access token, httpOnly refresh cookie
- Refresh-token thief — rotation plus family revocation on reuse

### Encryption posture

| Layer | MVP status |
| --- | --- |
| In transit | TLS at the production proxy; local HTTP allowed |
| At rest | Operator disk/backup encryption only; application does not encrypt rows |
| End-to-end | **Not provided.** The server can read future messages ([ADR 0009](adr/0009-encryption-and-threat-model.md)) |

### Out of scope (initial release)

- Formal penetration test, SOC2
- E2E encryption
- Password reset (no email or phone channel)
- Multi-instance shared rate limiting

## Secure development practices

| Topic | Policy |
| --- | --- |
| Secrets | `JWT_SECRET`, DB passwords — env only |
| CORS | Allow only the client origin (`http://localhost:3000` dev) |
| CSRF | Refresh cookie is `SameSite=Lax`; browser refresh goes through the Next.js Route Handler |
| Headers | API sends `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`. Next.js sends CSP, frame denial, `nosniff`, `Referrer-Policy`, and `Permissions-Policy`. HSTS belongs on the TLS proxy |
| Body size | JSON bodies limited to 16 KiB |
| SQL | ORM only |
| Rate limit | Login 20 / 15 min / IP; register 10 / hour / IP; chat send 60 / user / minute |
| Errors | Generic to client; detailed in server logs without content |
| Dependencies | Pin in `server/package.json`; review JWT updates |

## Privacy (minimal tracking)

- No email/phone collection.
- No third-party analytics in the client.
- Application logs: **no message body**, no JWT, no passwords.
- Optional features that increase tracking (read receipts, last seen) require explicit ADR and UI opt-in.

## Token storage in the browser

| Approach | XSS risk | Recommendation |
| --- | --- | --- |
| Access in memory | Lower exposure window | **Required** |
| Refresh in `httpOnly` cookie via Next.js Route Handler | Refresh not readable by JS | **Required** ([ADR 0004](adr/0004-browser-token-storage.md)) |
| Either token in `localStorage` | High | **Forbidden** |

## Security review triggers

Human review before merge when changing:

- JWT settings, TTL, rotation, reuse detection
- WebSocket auth handshake
- Membership or permission classes
- CORS, CSRF, cookie flags
- Message export, search indexing, logging pipelines
- New external services (email, push, object storage)

## Incident response

1. Rotate `JWT_SECRET` (invalidates all tokens — planned maintenance).
2. Revoke refresh tokens if compromise suspected.
3. Notify internal team; record post-mortem in tracker.

## Known limitations

- Panah is not end-to-end encrypted.
- Rate limits are in-memory and single-process.
- Access tokens are not denylisted; deactivation is the immediate kill switch.
- Health checks prove database connectivity with `SELECT 1`. They do not expose database errors.
- Chat REST and the WebSocket gateway enforce room membership. Live fan-out is in-process; a second API instance would not see those events until Redis is added.
- WebSocket frames are limited to 16 KiB.

## References

- [AGENTS.md](../AGENTS.md)
- [architecture.md](architecture.md)
- [messaging.md](messaging.md)
- [ADR 0002](adr/0002-jwt-username-auth.md)
- [ADR 0004](adr/0004-browser-token-storage.md)
- [ADR 0006](adr/0006-identity-and-retention.md)
- [ADR 0009](adr/0009-encryption-and-threat-model.md)
- [ADR 0010](adr/0010-session-reuse-and-auth-abuse.md)
