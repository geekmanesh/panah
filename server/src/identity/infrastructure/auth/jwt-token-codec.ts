import { Inject, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { JwtPayload, sign, verify } from "jsonwebtoken";

import { APP_CONFIG, AppConfig } from "../../../config/configuration";
import {
  AccessClaims,
  JwtTokenCodec,
  RefreshClaims,
  SignedRefreshToken,
} from "../../application/jwt-token-codec";

@Injectable()
export class JsonWebTokenCodec extends JwtTokenCodec {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    super();
  }

  signAccess(userId: number): string {
    return sign({ user_id: userId, token_use: "access" }, this.config.jwtSecret, {
      algorithm: "HS256",
      expiresIn: this.config.accessTtlSeconds,
      jwtid: randomUUID(),
    });
  }

  signRefresh(userId: number): SignedRefreshToken {
    const jti = randomUUID();
    const expiresAt = new Date(Date.now() + this.config.refreshTtlSeconds * 1000);
    const token = sign({ user_id: userId, token_use: "refresh" }, this.config.jwtSecret, {
      algorithm: "HS256",
      expiresIn: this.config.refreshTtlSeconds,
      jwtid: jti,
    });
    return { token, jti, expiresAt };
  }

  verifyAccess(token: string): AccessClaims | null {
    const payload = this.read(token, "access");
    return payload ? { userId: payload.userId } : null;
  }

  verifyRefresh(token: string): RefreshClaims | null {
    const payload = this.read(token, "refresh");
    if (!payload || !payload.jti) {
      return null;
    }
    return { userId: payload.userId, jti: payload.jti };
  }

  private read(token: string, tokenUse: "access" | "refresh"): { userId: number; jti: string | null } | null {
    try {
      const payload = verify(token, this.config.jwtSecret, { algorithms: ["HS256"] });
      if (!isRecord(payload)) {
        return null;
      }
      if (payload.token_use !== tokenUse || typeof payload.user_id !== "number") {
        return null;
      }
      const jti = typeof payload.jti === "string" ? payload.jti : null;
      return { userId: payload.user_id, jti };
    } catch {
      return null;
    }
  }
}

function isRecord(payload: string | JwtPayload): payload is JwtPayload {
  return typeof payload === "object" && payload !== null;
}
