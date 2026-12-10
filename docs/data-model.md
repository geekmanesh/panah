# Data model

Logical schema for chat. Physical tables live in Django migrations under `apps.chat` and `apps.users`.

## Entity relationship

```mermaid
erDiagram
  User ||--o{ RoomMember : has
  Room ||--o{ RoomMember : contains
  Room ||--o{ Message : contains
  User ||--o{ Message : sends

  User {
    uuid id PK
    string username UK
    string password_hash
    bool is_staff
    datetime created_at
  }

  Room {
    uuid id PK
    enum kind "direct|group"
    string title "nullable for DM"
    datetime created_at
    bigint message_sequence "last assigned"
  }

  RoomMember {
    uuid id PK
    uuid room_id FK
    uuid user_id FK
    enum role "member|admin"
    datetime joined_at
  }

  Message {
    uuid id PK
    uuid room_id FK
    uuid sender_id FK
    bigint sequence
    string client_id "idempotency per sender"
    text body
    datetime created_at
  }
```

## `User` (`apps.users`)

| Field | Type | Notes |
| --- | --- | --- |
| `id` | UUID or BigAuto | Prefer UUID for public ids in API |
| `username` | varchar, unique | Only public identifier; validate allowed charset |
| `password` | hashed | Django Argon2 |
| `is_active` | bool | Soft-disable account |
| `is_staff` | bool | Django admin only |
| `date_joined` | datetime | Account creation |

**Explicitly absent**: `email`, `phone`, legal name (optional display name may be added later as non-PII pseudonym).

## `Room`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Exposed in URLs |
| `kind` | `direct` \| `group` | DM exactly two members |
| `title` | varchar, nullable | Required for `group`; for DM derive from counterpart in API |
| `created_at` | datetime | |
| `message_sequence` | bigint | Increment atomically when persisting a message |

**Rules**:

- **Direct**: at most one room per unordered pair of users (enforce in service layer with canonical pair key or query).
- **Group**: created by a user who becomes `admin`.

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
| `body` | text | Max length enforced in API (e.g. 8–16 KB) |
| `created_at` | datetime | Server timestamp |

**Indexes**:

- `(room_id, sequence)` for history pagination
- `(sender_id, client_id)` unique

## Pagination

History API returns messages in **descending** `sequence` with cursor `?before_sequence=` or `?after_sequence=` for sync.

## Deletion and retention (policy placeholders)

| Action | MVP | Later |
| --- | --- | --- |
| User deletes own message | Soft-delete flag optional | Hard delete + tombstone event |
| User deletes account | Disable login; rooms remain | Anonymize sender in messages |
| Room delete | Admin-only for groups | Cascade rules documented |

Document team policy before implementing erasure.

## Attachments (future)

Separate `Attachment` table with `message_id`, `size`, `content_type`, storage key — out of foundation milestone.