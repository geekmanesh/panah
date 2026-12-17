# Data model

Logical schema. The identity tables exist in PostgreSQL via the NestJS migration `InitIdentity1734450000000`. Room and message tables are the chat target and are **not created yet**.

## Entity relationship

```mermaid
erDiagram
  User ||--o{ RoomMember : has
  Room ||--o{ RoomMember : contains
  Room ||--o{ Message : contains
  User ||--o{ Message : sends

  User {
    int id PK
    string username UK
    string password_hash
    bool is_active
    datetime created_at
  }

  Room {
    uuid id PK
    enum kind "direct|group"
    string title "nullable for DM"
    string direct_key UK "nullable; sorted user id pair"
    datetime created_at
    bigint message_sequence "last assigned"
  }

  RoomMember {
    uuid id PK
    uuid room_id FK
    int user_id FK
    enum role "member|admin"
    datetime joined_at
  }

  Message {
    uuid id PK
    uuid room_id FK
    int sender_id FK
    bigint sequence
    string client_id "idempotency per sender"
    text body
    datetime created_at
  }
```

## `User` (table `users`)

| Field | Type | Notes |
| --- | --- | --- |
| `id` | integer identity | Not used in public URLs |
| `username` | varchar(32), unique | `^[a-z0-9_]{3,32}$`, stored lowercase. Public identifier |
| `password_hash` | text | Argon2id |
| `is_active` | bool | Soft-disable account. Login fails while false |
| `created_at` | timestamptz | Account creation |

**Not collected**: email, phone, display name.

Refresh tokens live in `refresh_tokens`: `jti` (uuid), `user_id`, `expires_at`, `revoked_at`. A refresh JWT is usable only while `revoked_at` is null and `expires_at` is in the future. Rotation revokes the presented `jti` before issuing a new one.

## `Room`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Exposed in URLs |
| `kind` | `direct` \| `group` | DM exactly two members |
| `title` | varchar, nullable | Required for `group`; for DM derive from the other username in the API |
| `direct_key` | varchar, unique, nullable | Sorted `"<low_user_id>:<high_user_id>"` for `direct`; null for `group` |
| `created_at` | datetime | |
| `message_sequence` | bigint | Increment atomically when persisting a message |

**Rules**:

- **Direct**: exactly two members, and at most one room per pair via unique `direct_key` ([ADR 0006](adr/0006-identity-and-retention.md)).
- **Group**: created by a user who becomes `admin`. `direct_key` is null.

## `RoomMember`

| Field | Type | Notes |
| --- | --- | --- |
| `room_id` | FK | |
| `user_id` | FK | |
| `role` | `member` \| `admin` | Admins manage membership in groups |
| `joined_at` | datetime | |

Unique constraint: `(room_id, user_id)`.

## `Message`

| Field | Type | Notes |
| --- | --- | --- |
| `room_id` | FK | |
| `sender_id` | FK | Must be member at send time |
| `sequence` | bigint | Strictly increasing per room |
| `client_id` | varchar | Unique with `sender_id` for idempotency |
| `body` | text | Max **8192** characters |
| `created_at` | datetime | Server timestamp |

**Indexes**:

- `(room_id, sequence)` for history pagination
- `(sender_id, client_id)` unique

## Pagination

History API returns messages in **descending** `sequence` with cursor `?before_sequence=` or `?after_sequence=` for sync.

## Deletion and retention (MVP)

Decided in [ADR 0006](adr/0006-identity-and-retention.md):

| Action | MVP |
| --- | --- |
| Edit or delete a message | Not supported |
| Deactivate account | `is_active` false; messages keep the sender |
| Delete a room | Not supported |
| Erase an account | Not supported; needs a later ADR |

## Attachments (future)

Separate `Attachment` table with `message_id`, `size`, `content_type`, storage key — out of foundation milestone.