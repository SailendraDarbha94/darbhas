import {
  BadGatewayException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DELETION_GRACE_DAYS,
  type DeletionRequest,
  type DeletionResult,
  type DeletionStatus,
} from "@darbha/types";
import { Prisma } from "@darbha/db";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthUser } from "../auth/supabase-auth.guard";
import {
  MEDIA_BUCKET,
  chunk,
  mediaPathsOfTenant,
  mediaPathsOfWork,
  pathsToDelete,
} from "./media-paths";

/** Storage's bulk delete takes a list of paths; keep each call small. */
const PATHS_PER_CALL = 100;

const DAY_MS = 24 * 60 * 60 * 1000;

interface SupabaseAdmin {
  url: string;
  key: string;
}

/**
 * Request-based account deletion, as the App Store and Google Play require:
 * a signed-in person asks (and may cancel), an admin completes it within
 * DELETION_GRACE_DAYS. Completing removes the login at Supabase Auth, their
 * photos in Supabase Storage (service-role key), their site unless another
 * account shares it, their application and their profile. Each step is safe to
 * retry, so a failure part-way is fixed by completing again.
 */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Idempotent: a repeat (or a double tap) keeps the first date, so the 7 days never restart. */
  async requestDeletion(user: AuthUser): Promise<DeletionStatus> {
    await this.prisma.client.profile.updateMany({
      where: { id: user.id, deletionRequestedAt: null },
      data: { deletionRequestedAt: new Date() },
    });
    const profile = await this.prisma.client.profile.findUnique({
      where: { id: user.id },
      select: { deletionRequestedAt: true },
    });
    if (!profile) throw new UnauthorizedException("No profile for this user");
    return status(profile.deletionRequestedAt);
  }

  /** Idempotent: cancelling with nothing pending is fine. */
  async cancelDeletion(user: AuthUser): Promise<DeletionStatus> {
    await this.prisma.client.profile.updateMany({
      where: { id: user.id },
      data: { deletionRequestedAt: null },
    });
    return status(null);
  }

  /** Admin: every pending request, oldest first — the top of the list is due soonest. */
  async listRequests(): Promise<DeletionRequest[]> {
    const profiles = await this.prisma.client.profile.findMany({
      where: { deletionRequestedAt: { not: null } },
      orderBy: { deletionRequestedAt: "asc" },
      include: {
        tenant: {
          select: {
            id: true,
            slug: true,
            displayName: true,
            _count: { select: { works: true, profiles: true } },
          },
        },
      },
    });
    const emails = await this.emailsOf(profiles.map((p) => p.id));

    return profiles.map((p) => {
      const requestedAt = p.deletionRequestedAt!;
      return {
        userId: p.id,
        email: emails.get(p.id) ?? null,
        role: p.role,
        requestedAt: requestedAt.toISOString(),
        dueBy: dueBy(requestedAt).toISOString(),
        tenant: p.tenant
          ? {
              id: p.tenant.id,
              slug: p.tenant.slug,
              displayName: p.tenant.displayName,
              workCount: p.tenant._count.works,
            }
          : null,
        siteShared: (p.tenant?._count.profiles ?? 0) > 1,
      };
    });
  }

  /**
   * Admin: carry out a pending request. Order matters — their applications
   * (while the login's email can still be read), photos, the login, then the
   * rest of the database in one transaction — and every step tolerates having
   * already happened, so completing again after a failure finishes it. An
   * admin can't complete their own request; another admin has to.
   */
  async complete(userId: string, actor: AuthUser): Promise<DeletionResult> {
    const db = this.prisma.client;
    const profile = await db.profile.findUnique({ where: { id: userId } });
    if (!profile) throw new NotFoundException("No account with that id.");
    if (!profile.deletionRequestedAt) {
      throw new ConflictException("That account hasn't asked to be deleted.");
    }
    if (userId === actor.id) {
      throw new ConflictException("That's your own request — another admin has to complete it.");
    }
    if (profile.role === "admin" && (await db.profile.count({ where: { role: "admin" } })) <= 1) {
      throw new ConflictException("That's the only admin account. Make someone else an admin first.");
    }
    const supabase = this.supabaseAdmin();

    const tenantId = profile.tenantId;
    const siteShared = tenantId
      ? (await db.profile.count({ where: { tenantId, id: { not: userId } } })) > 0
      : false;
    const siteToDelete = tenantId && !siteShared ? tenantId : null;

    const removedApplications = await this.removeApplications(userId, siteToDelete);
    const removedImages = await this.removePhotos(
      await this.photosToRemove(userId, siteToDelete),
      supabase,
      removedApplications,
    );
    await this.removeLogin(userId, supabase, removedApplications, removedImages);

    await db.$transaction(async (tx) => {
      // Deleting the tenant cascades to its works and their claps.
      if (siteToDelete) await tx.tenant.deleteMany({ where: { id: siteToDelete } });
      // Any other site still naming them as owner keeps going, unowned.
      await tx.tenant.updateMany({ where: { ownerUserId: userId }, data: { ownerUserId: null } });
      await tx.profile.deleteMany({ where: { id: userId } });
    });

    this.logger.log(
      `Deleted account ${userId}: site ${siteToDelete ? "deleted" : "kept or none"}, ` +
        `${removedImages} photos, ${removedApplications} applications`,
    );
    return { ok: true, deletedSite: siteToDelete !== null, removedImages, removedApplications };
  }

  private supabaseAdmin(): SupabaseAdmin {
    const url = this.config.get<string>("SUPABASE_URL");
    const key = this.config.get<string>("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) {
      throw new ServiceUnavailableException("Account deletion isn't configured on this server.");
    }
    return { url, key };
  }

  /** Login emails by user id, from auth.users; a missing login just has no entry. */
  private async emailsOf(userIds: string[]): Promise<Map<string, string>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.prisma.client.$queryRaw<{ id: string; email: string | null }[]>`
      select id::text as id, email from auth.users
      where id in (${Prisma.join(userIds.map((id) => Prisma.sql`${id}::uuid`))})`;
    return new Map(rows.flatMap((r) => (r.email ? [[r.id, r.email] as const] : [])));
  }

  /**
   * Their applications. These are tied to a person mostly by email, so this
   * runs before the login (and the email with it) goes. When their site goes,
   * the approved application that created it is also found by its address, so
   * it's caught even when they applied with a different email from the one
   * they sign in with, or the login is already gone (a retry after it was
   * removed, or it was deleted by hand at Supabase). Deleting a site leaves its
   * applications behind, so an address can have older approved applications
   * from sites since deleted; only the newest is this site's, since a slug can
   * only be applied for again once the earlier site is gone. Without an email
   * nothing else can be matched, so that's logged for the admin.
   */
  private async removeApplications(userId: string, siteToDelete: string | null): Promise<number> {
    const db = this.prisma.client;
    const email = (await this.emailsOf([userId])).get(userId);
    const site = siteToDelete
      ? await db.tenant.findUnique({ where: { id: siteToDelete }, select: { slug: true } })
      : null;
    const siteApplication = site
      ? await db.application.findFirst({
          where: { requestedSlug: site.slug, status: "approved" },
          orderBy: { createdAt: "desc" },
          select: { id: true },
        })
      : null;

    // One delete with OR, so an application matching both is counted once.
    const matches: Prisma.ApplicationWhereInput[] = [];
    if (email) matches.push({ email: { equals: email, mode: "insensitive" } });
    if (siteApplication) matches.push({ id: siteApplication.id });
    const { count } = matches.length
      ? await db.application.deleteMany({ where: { OR: matches } })
      : { count: 0 };

    if (!email) {
      this.logger.warn(
        `Account deletion ${userId}: no login email found, so ` +
          `${siteApplication ? "only the application for their site" : "no application"} could be matched; ` +
          "check Applications for anything of theirs left over.",
      );
    }
    return count;
  }

  /**
   * Bucket paths to remove: what they uploaded, plus (when their site goes)
   * every photo that site points at — minus anything a surviving site or work
   * still points at. Family-scale data, so a full scan is fine.
   */
  private async photosToRemove(userId: string, siteToDelete: string | null): Promise<string[]> {
    const db = this.prisma.client;
    const [uploaded, tenants, works] = await Promise.all([
      db.$queryRaw<{ name: string }[]>`
        select name from storage.objects
        where bucket_id = ${MEDIA_BUCKET} and (owner_id = ${userId} or owner = ${userId}::uuid)`,
      db.tenant.findMany({ select: { id: true, avatarUrl: true } }),
      db.work.findMany({ select: { tenantId: true, coverUrl: true, media: true, body: true } }),
    ]);

    const candidates = uploaded.map((o) => o.name);
    const stillReferenced: string[] = [];
    for (const tenant of tenants) {
      (tenant.id === siteToDelete ? candidates : stillReferenced).push(...mediaPathsOfTenant(tenant));
    }
    for (const work of works) {
      (work.tenantId === siteToDelete ? candidates : stillReferenced).push(...mediaPathsOfWork(work));
    }
    return pathsToDelete(candidates, stillReferenced);
  }

  /**
   * Through the Storage API: Supabase blocks direct SQL deletes on
   * storage.objects. Paths that are already gone are skipped by Storage, so a
   * retry is harmless. Returns how many objects Storage reports removed.
   */
  private async removePhotos(
    paths: string[],
    { url, key }: SupabaseAdmin,
    removedApplications: number,
  ): Promise<number> {
    let removed = 0;
    for (const prefixes of chunk(paths, PATHS_PER_CALL)) {
      const nothingElse = removedSoFar(removedApplications, removed);
      let res: Response;
      try {
        res = await fetch(`${url}/storage/v1/object/${MEDIA_BUCKET}`, {
          method: "DELETE",
          headers: adminHeaders(key),
          body: JSON.stringify({ prefixes }),
          signal: AbortSignal.timeout(10_000),
        });
      } catch (e) {
        throw this.upstreamFailure("photos", fetchFailure(e), nothingElse);
      }
      if (!res.ok) throw this.upstreamFailure("photos", await responseFailure(res), nothingElse);

      const body: unknown = await res.json().catch(() => null);
      removed += Array.isArray(body) ? body.length : prefixes.length;
    }
    return removed;
  }

  /** A login that's already gone (404) counts as deleted, so a retry carries on. */
  private async removeLogin(
    userId: string,
    { url, key }: SupabaseAdmin,
    removedApplications: number,
    removedImages: number,
  ) {
    const nothingElse = removedSoFar(removedApplications, removedImages);
    let res: Response;
    try {
      res = await fetch(`${url}/auth/v1/admin/users/${userId}`, {
        method: "DELETE",
        headers: adminHeaders(key),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (e) {
      throw this.upstreamFailure("the login", fetchFailure(e), nothingElse);
    }
    if (res.ok || res.status === 404) return;
    throw this.upstreamFailure("the login", await responseFailure(res), nothingElse);
  }

  private upstreamFailure(what: "photos" | "the login", reason: string, nothingElse: string) {
    this.logger.warn(`Account deletion: deleting ${what} at Supabase failed: ${reason}`);
    return new BadGatewayException(`Couldn't delete ${what} at Supabase: ${reason}. ${nothingElse}`);
  }
}

function status(requestedAt: Date | null): DeletionStatus {
  return {
    deletionRequestedAt: requestedAt?.toISOString() ?? null,
    dueBy: requestedAt ? dueBy(requestedAt).toISOString() : null,
  };
}

function dueBy(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + DELETION_GRACE_DAYS * DAY_MS);
}

/**
 * Ends a 502 message: what this attempt had already removed before Supabase
 * failed, e.g. "1 application and 3 photos were already removed; nothing else
 * was changed." Completing again finishes the rest.
 */
function removedSoFar(applications: number, photos: number): string {
  const done = [counted(applications, "application"), counted(photos, "photo")].filter(Boolean);
  if (done.length === 0) return "Nothing else was changed.";
  const verb = applications + photos === 1 ? "was" : "were";
  return `${done.join(" and ")} ${verb} already removed; nothing else was changed.`;
}

/** "1 photo", "3 photos"; "" for none. */
function counted(n: number, noun: string): string {
  return n > 0 ? `${n} ${noun}${n === 1 ? "" : "s"}` : "";
}

function adminHeaders(key: string) {
  return { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
}

/** Supabase Auth answers `{ msg }`, Storage `{ message }`. */
async function responseFailure(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { msg?: unknown; message?: unknown } | null;
  const message = body?.msg ?? body?.message;
  // The caller adds its own full stop.
  return typeof message === "string" && message
    ? message.replace(/\.$/, "")
    : `Supabase responded ${res.status}`;
}

/** fetch rejects with a TimeoutError when AbortSignal.timeout fires, a TypeError when it can't connect. */
function fetchFailure(e: unknown): string {
  const name = typeof e === "object" && e !== null && "name" in e ? e.name : undefined;
  return name === "TimeoutError" ? "no answer within 10 seconds" : "the connection failed";
}
