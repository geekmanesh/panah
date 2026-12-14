# Security

Panah is a chat product in a **privacy-sensitive** space. Security and authorization are part of the feature set, not an afterthought.

## Identity and access (decided)

| Topic | Decision |
| --- | --- |
| **Authentication** | Username + password only (no email, no phone, no social login for product) |
| **Token model** | **JWT** via `djangorestframework-simplejwt` |
| **Access token** | **15 minutes**; sent as `Authorization: Bearer`; memory only ([ADR 0004](adr/0004-browser-token-storage.md)) |
| **Refresh token** | **7 days**; rotated on every use; blacklisted on logout |
| **Password storage** | Django default **Argon2** (`argon2-cffi` in project) |
| **Authorization** | **Room membership**; default deny on all chat resources |
| **MFA** | Not in MVP; django-allauth MFA present in scaffold — disable for API-only path or remove later |
| **Admin** | Django admin for staff; separate from chat JWT (session or staff-only policy) |

### Registration and login rules

- Usernames: `^[a-z0-9_]{3,32}$`, stored lowercase, unique ([ADR 0006](adr/0006-identity-and-retention.md)).
- Passwords: Django validators (length, common password, similarity) and Argon2.
- No email verification. Product registration does not use django-allauth.
- Login failure text is always “Invalid credentials”.

### JWT claims (minimal)

Include only what the client needs:

- `user_id`
- `exp`, `iat`, `jti` (blacklist is on)

Do **not** embed roles in JWT for chat; load membership from DB per request/consumer.

### WebSocket authentication

1. JWT validated on `auth` message (signature, expiry, user active).
2. Close connection on failure; no anonymous subscribe to rooms.
3. Do not log token strings or message bodies.

Preferred transport: **WSS** behind TLS-terminated proxy.

## Threat model

### Assets

- Password hashes and refresh tokens
- Message plaintext in PostgreSQL
- JWT signing key (`SECRET_KEY` / dedicated signing key)
- Room membership (who talks to whom — metadata sensitive)

### Adversaries

- Network attackers (MITM) — mitigated with TLS
- Authenticated users seeking other users’ rooms or history
- Automated credential stuffing
- XSS stealing tokens from browser

### Out of scope (initial release)

- Formal penetration test, SOC2
- E2E encryption (messages are server-readable for MVP; document clearly)

## Secure development practices

| Topic | Policy |
| --- | --- |
| Secrets | `SECRET_KEY`, DB passwords, JWT signing — env only |
| CORS | Allow only the client origin (`http://localhost:3000` dev) |
| CSRF | Less relevant for Bearer JWT from SPA; required if refresh in cookie + same-site |
| Headers | `SECURE_*`, CSP on Next.js; restrict `connect-src` to API/WS |
| SQL | ORM only |
| Rate limit | Login, register, `message.send` |
| Errors | Generic to client; detailed in server logs without content |
| Dependencies | Pin in `pyproject.toml` / `package-lock.json`; review JWT and Channels updates |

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

- JWT settings, TTL, rotation, blacklist
- WebSocket auth handshake
- Membership or permission classes
- CORS, CSRF, cookie flags
- Message export, search indexing, logging pipelines
- New external services (email, push, object storage)

## Incident response

1. Rotate `SECRET_KEY` / JWT signing key (invalidates all tokens — planned maintenance).
2. Invalidate refresh tokens if compromise suspected.
3. Notify internal team; record post-mortem in tracker.

## References

- [AGENTS.md](../AGENTS.md)
- [architecture.md](architecture.md)
- [messaging.md](messaging.md)
- [ADR 0002](adr/0002-jwt-username-auth.md)
- [ADR 0004](adr/0004-browser-token-storage.md)
- [ADR 0006](adr/0006-identity-and-retention.md)