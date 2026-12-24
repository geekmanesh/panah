import { MigrationInterface, QueryRunner } from "typeorm";

export class InitChat1734450000003 implements MigrationInterface {
  name = "InitChat1734450000003";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS rooms (
        id uuid PRIMARY KEY,
        kind varchar(16) NOT NULL,
        title varchar(80),
        direct_key varchar(64),
        created_at timestamptz NOT NULL,
        message_sequence bigint NOT NULL DEFAULT 0,
        CONSTRAINT rooms_kind_allowed CHECK (kind IN ('direct', 'group')),
        CONSTRAINT rooms_direct_key_key UNIQUE (direct_key),
        CONSTRAINT rooms_kind_shape CHECK (
          (kind = 'direct' AND direct_key IS NOT NULL AND title IS NULL)
          OR (kind = 'group' AND direct_key IS NULL AND title IS NOT NULL)
        ),
        CONSTRAINT rooms_sequence_nonnegative CHECK (message_sequence >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS room_members (
        room_id uuid NOT NULL REFERENCES rooms (id),
        user_id integer NOT NULL REFERENCES users (id),
        role varchar(16) NOT NULL,
        joined_at timestamptz NOT NULL,
        PRIMARY KEY (room_id, user_id),
        CONSTRAINT room_members_role_allowed CHECK (role IN ('member', 'admin'))
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS room_members_user_id_idx ON room_members (user_id)
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id uuid PRIMARY KEY,
        room_id uuid NOT NULL REFERENCES rooms (id),
        sender_id integer NOT NULL REFERENCES users (id),
        sequence bigint NOT NULL,
        client_id uuid NOT NULL,
        body text NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT messages_room_sequence_key UNIQUE (room_id, sequence),
        CONSTRAINT messages_sender_client_key UNIQUE (sender_id, client_id),
        CONSTRAINT messages_sequence_positive CHECK (sequence > 0),
        CONSTRAINT messages_body_length CHECK (char_length(body) BETWEEN 1 AND 8192)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS messages_room_sequence_idx ON messages (room_id, sequence)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS messages`);
    await queryRunner.query(`DROP TABLE IF EXISTS room_members`);
    await queryRunner.query(`DROP TABLE IF EXISTS rooms`);
  }
}
