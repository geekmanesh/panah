import { MigrationInterface, QueryRunner } from "typeorm";

export class HardenIdentitySchema1734450000002 implements MigrationInterface {
  name = "HardenIdentitySchema1734450000002";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
      ADD CONSTRAINT users_username_format
      CHECK (username ~ '^[a-z0-9-]{3,32}$')
    `);
    await queryRunner.query(`
      ALTER TABLE refresh_tokens
      ADD CONSTRAINT refresh_tokens_revoke_reason_allowed
      CHECK (
        revoke_reason IS NULL
        OR revoke_reason IN ('rotated', 'logout', 'inactive', 'reuse')
      )
    `);
    await queryRunner.query(`
      ALTER TABLE refresh_tokens
      ADD CONSTRAINT refresh_tokens_revoke_reason_requires_revoked_at
      CHECK (revoke_reason IS NULL OR revoked_at IS NOT NULL)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS refresh_tokens_user_active_idx
      ON refresh_tokens (user_id)
      WHERE revoked_at IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS refresh_tokens_user_active_idx`);
    await queryRunner.query(`
      ALTER TABLE refresh_tokens
      DROP CONSTRAINT IF EXISTS refresh_tokens_revoke_reason_requires_revoked_at
    `);
    await queryRunner.query(`
      ALTER TABLE refresh_tokens
      DROP CONSTRAINT IF EXISTS refresh_tokens_revoke_reason_allowed
    `);
    await queryRunner.query(`
      ALTER TABLE users
      DROP CONSTRAINT IF EXISTS users_username_format
    `);
  }
}
