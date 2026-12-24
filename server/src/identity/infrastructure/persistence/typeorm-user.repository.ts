import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { QueryFailedError, Repository } from "typeorm";

import { UsernameTakenError } from "../../domain/errors";
import { User } from "../../domain/user";
import { UserRepository } from "../../domain/user.repository";
import { Username } from "../../domain/username";
import { toDomainUser } from "./user.mapper";
import { UserRecord } from "./user.record";

@Injectable()
export class TypeormUserRepository extends UserRepository {
  constructor(
    @InjectRepository(UserRecord)
    private readonly records: Repository<UserRecord>,
  ) {
    super();
  }

  async findByUsername(username: Username): Promise<User | null> {
    const row = await this.records.findOne({ where: { username: username.value } });
    return row ? toDomainUser(row) : null;
  }

  async findById(id: number): Promise<User | null> {
    const row = await this.records.findOne({ where: { id } });
    return row ? toDomainUser(row) : null;
  }

  async insert(user: User): Promise<User> {
    try {
      const saved = await this.records.save(
        this.records.create({
          username: user.username.value,
          passwordHash: user.passwordHash,
          isActive: user.isActive,
          createdAt: user.createdAt,
        }),
      );
      return user.withId(saved.id);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UsernameTakenError();
      }
      throw error;
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof QueryFailedError && (error.driverError as { code?: string }).code === "23505";
}
