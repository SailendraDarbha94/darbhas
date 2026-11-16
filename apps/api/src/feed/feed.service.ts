import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const DEFAULT_DAYS = 30;
const LIMIT = 60;

/** Published works across every visible writer, newest first — the app's home feed. */
@Injectable()
export class FeedService {
  constructor(private readonly prisma: PrismaService) {}

  recent(days = DEFAULT_DAYS) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return this.prisma.client.work.findMany({
      where: { published: true, publishedAt: { gte: since }, tenant: { status: "active" } },
      orderBy: { publishedAt: "desc" },
      take: LIMIT,
      include: {
        tenant: {
          select: { id: true, slug: true, displayName: true, genre: true, theme: true, avatarUrl: true },
        },
      },
    });
  }
}
