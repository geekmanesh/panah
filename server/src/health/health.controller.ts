import { Controller, Get, HttpException, HttpStatus } from "@nestjs/common";
import { DataSource } from "typeorm";

@Controller("health")
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async health(): Promise<{ status: string }> {
    try {
      await this.dataSource.query("SELECT 1");
      return { status: "ok" };
    } catch {
      throw new HttpException({ status: "unavailable" }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
