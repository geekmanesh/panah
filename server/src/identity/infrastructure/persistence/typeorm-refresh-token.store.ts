import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

import {
  RefreshRevokeReason,
  RefreshTokenRecord as RefreshTokenProps,
  RefreshTokenStore,
  StoredRefreshToken,
} from "../../application/refresh-token.store";
import { RefreshTokenRecord } from "./refresh-token.record";

@Injectable()
export class TypeormRefreshTokenStore extends RefreshTokenStore {
  constructor(
    @InjectRepository(RefreshTokenRecord)
    private readonly records: Repository<RefreshTokenRecord>,
    private readonly dataSource: DataSource,
  ) {
    super();
  }

  async save(record: RefreshTokenProps): Promise<void> {
    await this.records.save(
      this.records.create({
        jti: record.jti,
        userId: record.userId,
        expiresAt: record.expiresAt,
        revokedAt: null,
        revokeReason: null,
      }),
    );
  }

  async find(jti: string): Promise<StoredRefreshToken | null> {
    const row = await this.records.findOne({ where: { jti } });
    if (!row) {
      return null;
    }
    return {
      jti: row.jti,
      userId: row.userId,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      revokeReason: row.revokeReason,
    };
  }

  async revoke(jti: string, at: Date, reason: RefreshRevokeReason): Promise<boolean> {
    const result = await this.records
      .createQueryBuilder()
      .update(RefreshTokenRecord)
      .set({ revokedAt: at, revokeReason: reason })
      .where("jti = :jti", { jti })
      .andWhere("revoked_at IS NULL")
      .andWhere("expires_at > :at", { at })
      .execute();
    return (result.affected ?? 0) > 0;
  }

  async rotate(currentJti: string, next: RefreshTokenProps, at: Date): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(RefreshTokenRecord)
        .set({ revokedAt: at, revokeReason: "rotated" })
        .where("jti = :jti", { jti: currentJti })
        .andWhere("revoked_at IS NULL")
        .andWhere("expires_at > :at", { at })
        .execute();
      if ((result.affected ?? 0) === 0) {
        return false;
      }
      await manager.save(
        manager.create(RefreshTokenRecord, {
          jti: next.jti,
          userId: next.userId,
          expiresAt: next.expiresAt,
          revokedAt: null,
          revokeReason: null,
        }),
      );
      return true;
    });
  }

  async revokeAllForUser(userId: number, at: Date, reason: RefreshRevokeReason): Promise<void> {
    await this.records
      .createQueryBuilder()
      .update(RefreshTokenRecord)
      .set({ revokedAt: at, revokeReason: reason })
      .where("user_id = :userId", { userId })
      .andWhere("revoked_at IS NULL")
      .execute();
  }
}
