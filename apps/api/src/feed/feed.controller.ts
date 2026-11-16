import { Controller, Get, Query } from "@nestjs/common";
import { FeedService } from "./feed.service";
import { FeedQueryDto } from "./dto";

/** Public: what's new across the family, for the app's home screen. */
@Controller("feed")
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  @Get()
  recent(@Query() query: FeedQueryDto) {
    return this.feed.recent(query.days);
  }
}
