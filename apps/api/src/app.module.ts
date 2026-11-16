import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { TenantsModule } from "./tenants/tenants.module";
import { WorksModule } from "./works/works.module";
import { ApplicationsModule } from "./applications/applications.module";
import { ClapsModule } from "./claps/claps.module";
import { FeedModule } from "./feed/feed.module";
import { AccountModule } from "./account/account.module";
import { HealthController } from "./health.controller";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    TenantsModule,
    WorksModule,
    ApplicationsModule,
    ClapsModule,
    FeedModule,
    AccountModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
