import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AccountService } from "./account.service";
import { SupabaseAuthGuard, type AuthUser } from "../auth/supabase-auth.guard";
import { AdminGuard } from "../auth/admin.guard";
import { CurrentUser } from "../auth/current-user.decorator";

/**
 * Account deletion, request-based: the signed-in person asks (or cancels) for
 * their own account; an admin sees the requests and completes them.
 */
@Controller("account")
export class AccountController {
  constructor(private readonly account: AccountService) {}

  /** Signed in: ask for your own account to be deleted. Repeating keeps the first date. */
  @UseGuards(SupabaseAuthGuard)
  @Post("deletion-request")
  @HttpCode(200)
  request(@CurrentUser() user: AuthUser) {
    return this.account.requestDeletion(user);
  }

  /** Signed in: change your mind while the request is pending. */
  @UseGuards(SupabaseAuthGuard)
  @Delete("deletion-request")
  cancel(@CurrentUser() user: AuthUser) {
    return this.account.cancelDeletion(user);
  }

  /** Admin: pending requests, oldest first. */
  @UseGuards(SupabaseAuthGuard, AdminGuard)
  @Get("deletion-requests")
  list() {
    return this.account.listRequests();
  }

  /**
   * Admin: delete the account — login, photos, site (unless shared),
   * application, profile. Never your own: another admin completes that.
   */
  @UseGuards(SupabaseAuthGuard, AdminGuard)
  @Post("deletion-requests/:userId/complete")
  @HttpCode(200)
  complete(@Param("userId", ParseUUIDPipe) userId: string, @CurrentUser() user: AuthUser) {
    return this.account.complete(userId, user);
  }
}
