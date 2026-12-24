# ADR 0009: Encryption posture and MVP threat model

## Status

Accepted — December 2026

## Context

Panah stores credentials today and will store message plaintext when chat lands. The product must not claim protections it does not implement. [security.md](../security.md) already said messages are server-readable in the MVP, but it did not separate encryption in transit, encryption at rest, and end-to-end encryption, and it did not say who can read which asset.

## Problem

Without an explicit posture, later chat work could mix TLS, disk encryption, and E2EE, or invent a custom protocol. Custom cryptography is out of bounds.

## Considered alternatives

1. **Implement E2EE now** (for example MLS or a Signal-style Double Ratchet). Rejected for this slice: no device model, no key verification UX, no multi-device recovery, and chat itself is not built.
2. **Claim “encrypted chat” because TLS or disk encryption exists.** Rejected: those controls do not stop the server or a database administrator from reading messages.
3. **Document a server-readable MVP and defer E2EE to a later ADR.** Chosen.

## Decision

### Who can read what (MVP)

| Reader | Password hash | Refresh token ids | Message plaintext (when chat exists) | Membership metadata |
| --- | --- | --- | --- | --- |
| The account owner | No (hash only) | Via the httpOnly cookie / API response at issue time | Own rooms | Own rooms |
| Another signed-in user | No | No | Only rooms they belong to | Only rooms they belong to |
| NestJS process | Yes | Yes | Yes | Yes |
| PostgreSQL administrator | Yes | Yes | Yes | Yes |
| Host / infrastructure administrator | Possible via disk, backups, memory | Same | Same | Same |
| Network attacker without TLS | Possible | Possible | Possible | Possible |

Panah is **not** end-to-end encrypted. Operators must say that clearly.

### Encryption in transit

Production traffic uses HTTPS and WSS terminated at a reverse proxy. The NestJS and Next.js processes may speak HTTP on a private network behind that proxy. Local development may use HTTP.

### Encryption at rest

Not implemented by the application. Disk, volume, or backup encryption is an operator control. Database compromise still exposes password hashes, refresh-token ids, and future message bodies.

### End-to-end encryption

Deferred. A later ADR must choose an established protocol and cover identity keys, device keys, session setup, forward secrecy, post-compromise security, key verification, group encryption, device revocation, lost-device recovery, and attachments. Until that ADR is accepted and implemented, do not add home-grown message encryption.

## Reasons

- Matches the current identity-only codebase and the “server-readable MVP” product note.
- Keeps cryptographic design as a separate decision with prerequisites.
- Gives chat authorization a clear job: membership checks, not confidentiality from the server.

## Consequences

- **Positive**: Security claims stay honest. Chat can ship with membership authorization first.
- **Negative**: A compromised server, database, or backup exposes message content.
- **Security implications**: TLS is mandatory in production. Access control and logging hygiene matter more while the server can read messages.
- **Operational implications**: Production deploy needs a TLS proxy. Backups are sensitive. E2EE remains a roadmap item, not a hidden property.

## Follow-up

Chat implementation must enforce room membership on every read and write. E2EE stays deferred until its ADR.
