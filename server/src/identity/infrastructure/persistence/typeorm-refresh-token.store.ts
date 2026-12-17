import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { RefreshTokenRecord as RefreshTokenProps, RefreshTokenStore } from "../../application/refresh-token.store";
import { RefreshTokenRecord } from "./refresh-token.record";

@Injectable()
export class TypeormRefreshTokenStore extends RefreshTokenStore {
  constructor(
    @InjectRepository(RefreshTokenRecord)
    private readonly records: Repository<RefreshTokenRecord>,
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
      }),
    );
  }

  async revoke(jti: string, at: Date): Promise<boolean> {
    const result = await this.records
      .createQueryBuilder()
      .update(RefreshTokenRecord)
      .set({ revokedAt: at })
      .where("jti = :jti", { jti })
      .andWhere("revoked_at IS NULL")
      .andWhere("expires_at > :at", { at })
      .execute();
    return (result.affected ?? 0) > 0;
  }
}
