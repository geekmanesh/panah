import { MigrationInterface, QueryRunner } from "typeorm";

export class AddRefreshRevokeReason1734450000001 implements MigrationInterface {
  name = "AddRefreshRevokeReason1734450000001";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE refresh_tokens
      ADD COLUMN IF NOT EXISTS revoke_reason varchar(16)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE refresh_tokens
      DROP COLUMN IF EXISTS revoke_reason
    `);
  }
}
