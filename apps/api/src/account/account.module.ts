import { Module } from "@nestjs/common";
import { AccountController } from "./account.controller";
import { AccountService } from "./account.service";

/** Request-based account deletion (store requirement): writers ask, admins complete. */
@Module({
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
