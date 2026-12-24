import { randomUUID } from "node:crypto";

import { InvalidCredentialsError, InvalidUsernameError, UsernameTakenError, WeakPasswordError } from "../domain/errors";
import { User } from "../domain/user";
import { UserRepository } from "../domain/user.repository";
import { Username } from "../domain/username";
import { IssueSession } from "./issue-session";
import { JwtTokenCodec, RefreshClaims, SignedRefreshToken } from "./jwt-token-codec";
import { LoginUser } from "./login-user";
import { LogoutSession } from "./logout-session";
import { PasswordHasher } from "./password-hasher";
import { RefreshSession } from "./refresh-session";
import {
  RefreshRevokeReason,
  RefreshTokenRecord,
  RefreshTokenStore,
  StoredRefreshToken,
} from "./refresh-token.store";
import { RegisterUser } from "./register-user";

class MemoryUsers extends UserRepository {
  readonly rows: User[] = [];
  private nextId = 1;

  async findByUsername(username: Username): Promise<User | null> {
    return this.rows.find((user) => user.username.value === username.value) ?? null;
  }

  async findById(id: number): Promise<User | null> {
    return this.rows.find((user) => user.id === id) ?? null;
  }

  async insert(user: User): Promise<User> {
    if (await this.findByUsername(user.username)) {
      throw new UsernameTakenError();
    }
    const saved = user.withId(this.nextId);
    this.nextId += 1;
    this.rows.push(saved);
    return saved;
  }
}

class MemoryRefreshTokens extends RefreshTokenStore {
  readonly rows: StoredRefreshToken[] = [];

  async save(record: RefreshTokenRecord): Promise<void> {
    this.rows.push({ ...record, revokedAt: null, revokeReason: null });
  }

  async find(jti: string): Promise<StoredRefreshToken | null> {
    return this.rows.find((item) => item.jti === jti) ?? null;
  }

  async revoke(jti: string, at: Date, reason: RefreshRevokeReason): Promise<boolean> {
    const row = this.rows.find((item) => item.jti === jti && item.revokedAt === null && item.expiresAt > at);
    if (!row) {
      return false;
    }
    row.revokedAt = at;
    row.revokeReason = reason;
    return true;
  }

  async rotate(currentJti: string, next: RefreshTokenRecord, at: Date): Promise<boolean> {
    const revoked = await this.revoke(currentJti, at, "rotated");
    if (!revoked) {
      return false;
    }
    await this.save(next);
    return true;
  }

  async revokeAllForUser(userId: number, at: Date, reason: RefreshRevokeReason): Promise<void> {
    for (const row of this.rows) {
      if (row.userId === userId && row.revokedAt === null) {
        row.revokedAt = at;
        row.revokeReason = reason;
      }
    }
  }
}

class FakeHasher extends PasswordHasher {
  verifies = 0;

  async hash(plain: string): Promise<string> {
    return `hash:${plain}`;
  }

  async verify(passwordHash: string, plain: string): Promise<boolean> {
    this.verifies += 1;
    return passwordHash === `hash:${plain}`;
  }
}

class FakeCodec extends JwtTokenCodec {
  signAccess(userId: number): string {
    return `access:${userId}`;
  }

  signRefresh(userId: number): SignedRefreshToken {
    const jti = randomUUID();
    return {
      token: `refresh:${userId}:${jti}`,
      jti,
      expiresAt: new Date(Date.now() + 60_000),
    };
  }

  verifyAccess(token: string) {
    const match = /^access:(\d+)$/.exec(token);
    return match ? { userId: Number(match[1]) } : null;
  }

  verifyRefresh(token: string): RefreshClaims | null {
    const match = /^refresh:(\d+):([0-9a-f-]+)$/.exec(token);
    return match ? { userId: Number(match[1]), jti: match[2] } : null;
  }
}

function build() {
  const users = new MemoryUsers();
  const refreshTokens = new MemoryRefreshTokens();
  const tokens = new FakeCodec();
  const sessions = new IssueSession(tokens, refreshTokens);
  const passwords = new FakeHasher();
  return {
    users,
    refreshTokens,
    passwords,
    register: new RegisterUser(users, passwords, sessions),
    login: new LoginUser(users, passwords, sessions, "hash:dummy-password-not-used-for-login"),
    refresh: new RefreshSession(tokens, refreshTokens, users),
    logout: new LogoutSession(tokens, refreshTokens),
  };
}

describe("identity use cases", () => {
  it("registers a lowercased username and logs in with any case", async () => {
    const auth = build();
    const created = await auth.register.execute("Alice-1", "Sup3r-secret-pass");
    expect(created.username).toBe("alice-1");
    expect(created.access).toMatch(/^access:/);
    expect(created.refresh).toMatch(/^refresh:1:/);

    const loggedIn = await auth.login.execute("ALICE-1", "Sup3r-secret-pass");
    expect(loggedIn.username).toBe("alice-1");

    const rotated = await auth.refresh.execute(loggedIn.refresh);
    expect(rotated.access).toBe("access:1");

    await auth.logout.execute(1, rotated.refresh);
    await expect(auth.refresh.execute(rotated.refresh)).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it("revokes the session family when a rotated refresh token is reused", async () => {
    const auth = build();
    await auth.register.execute("alice-1", "Sup3r-secret-pass");
    const first = await auth.login.execute("alice-1", "Sup3r-secret-pass");
    const second = await auth.login.execute("alice-1", "Sup3r-secret-pass");
    const rotated = await auth.refresh.execute(first.refresh);

    await expect(auth.refresh.execute(first.refresh)).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(auth.refresh.execute(rotated.refresh)).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(auth.refresh.execute(second.refresh)).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it("does not revoke other sessions when a logged-out refresh token is reused", async () => {
    const auth = build();
    await auth.register.execute("alice-1", "Sup3r-secret-pass");
    const first = await auth.login.execute("alice-1", "Sup3r-secret-pass");
    const second = await auth.login.execute("alice-1", "Sup3r-secret-pass");
    await auth.logout.execute(1, first.refresh);

    await expect(auth.refresh.execute(first.refresh)).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(auth.refresh.execute(second.refresh)).resolves.toMatchObject({ access: "access:1" });
  });

  it("uses one failure for unknown users and bad passwords", async () => {
    const auth = build();
    await expect(auth.login.execute("missing", "Sup3r-secret-pass")).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(auth.passwords.verifies).toBe(1);
    await auth.register.execute("alice-1", "Sup3r-secret-pass");
    await expect(auth.login.execute("alice-1", "wrong-password-1")).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it("rejects a bad username, a weak password, and a taken username", async () => {
    const auth = build();
    await expect(auth.register.execute("Bad.Name", "Sup3r-secret-pass")).rejects.toBeInstanceOf(InvalidUsernameError);
    await expect(auth.register.execute("alice_1", "Sup3r-secret-pass")).rejects.toBeInstanceOf(InvalidUsernameError);
    await expect(auth.register.execute("alice-1", "short")).rejects.toBeInstanceOf(WeakPasswordError);
    await auth.register.execute("alice-1", "Sup3r-secret-pass");
    await expect(auth.register.execute("alice-1", "Sup3r-secret-pass")).rejects.toBeInstanceOf(UsernameTakenError);
  });
});
