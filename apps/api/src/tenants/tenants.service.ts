import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { RESERVED_SLUGS } from "@darbha/types";
import type { Prisma } from "@darbha/db";
import { PrismaService } from "../prisma/prisma.service";
import { InviteService } from "../invites/invite.service";
import type { AuthUser } from "../auth/supabase-auth.guard";
import type { CreateTenantDto, UpdateTenantDto } from "./dto";

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invites: InviteService,
  ) {}

  listActive() {
    return this.prisma.client.tenant.findMany({
      where: { status: "active" },
      orderBy: { createdAt: "asc" },
    });
  }

  listAll() {
    return this.prisma.client.tenant.findMany({ orderBy: { createdAt: "asc" } });
  }

  /**
   * The caller's own role and tenant — how a writer's dashboard finds their
   * site — plus whether they've asked for their account to be deleted, and
   * whether another account shares their site (so deleting theirs keeps it).
   */
  async getMine(user: AuthUser) {
    const db = this.prisma.client;
    const [tenant, others] = user.tenantId
      ? await Promise.all([
          db.tenant.findUnique({ where: { id: user.tenantId } }),
          db.profile.count({ where: { tenantId: user.tenantId, id: { not: user.id } } }),
        ])
      : [null, 0];
    return {
      role: user.role,
      tenantId: user.tenantId,
      tenant,
      siteShared: others > 0,
      deletionRequestedAt: user.deletionRequestedAt?.toISOString() ?? null,
    };
  }

  async getBySlugWithWorks(slug: string) {
    const tenant = await this.prisma.client.tenant.findFirst({
      where: { slug, status: "active" },
      include: {
        works: {
          where: { published: true },
          orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
        },
      },
    });
    if (!tenant) throw new NotFoundException(`No tenant with slug "${slug}"`);
    return tenant;
  }

  /** Pass `db` to run inside a caller's transaction (e.g. application approval). */
  async create(dto: CreateTenantDto, db: Prisma.TransactionClient = this.prisma.client) {
    if (RESERVED_SLUGS.includes(dto.slug)) {
      throw new ConflictException(`Slug "${dto.slug}" is reserved`);
    }
    const existing = await db.tenant.findUnique({ where: { slug: dto.slug } });
    if (existing) throw new ConflictException(`Slug "${dto.slug}" is already taken`);

    return db.tenant.create({
      data: {
        slug: dto.slug,
        displayName: dto.displayName,
        tagline: dto.tagline,
        genre: dto.genre,
        bio: dto.bio,
        theme: (dto.theme ?? { preset: "ivory" }) as Prisma.InputJsonValue,
        profile: dto.profile as Prisma.InputJsonValue | undefined,
        avatarUrl: dto.avatarUrl,
        ownerUserId: dto.ownerUserId,
      },
    });
  }

  async update(id: string, dto: UpdateTenantDto, user: AuthUser) {
    if (user.role !== "admin" && user.tenantId !== id) {
      throw new ForbiddenException("You can only edit your own site");
    }
    // Writers cannot reassign ownership or hide themselves via this route.
    const { ownerUserId, status, ...writerSafe } = dto;
    const data = user.role === "admin" ? dto : writerSafe;

    const tenant = await this.prisma.client.tenant.findUnique({ where: { id } });
    if (!tenant) throw new NotFoundException("Tenant not found");

    return this.prisma.client.tenant.update({
      where: { id },
      data: {
        ...data,
        theme: data.theme as Prisma.InputJsonValue | undefined,
        profile: data.profile as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async remove(id: string) {
    await this.prisma.client.tenant.delete({ where: { id } });
    return { ok: true };
  }

  /**
   * Admin: email a writer their login invite for an existing site — how sites
   * that predate applications (or were seeded) get their writer onboarded.
   */
  async invite(id: string, email: string) {
    const tenant = await this.prisma.client.tenant.findUnique({ where: { id } });
    if (!tenant) throw new NotFoundException("Site not found");
    return this.invites.inviteWriter(email, id);
  }
}
