import type { Href } from 'expo-router';

/**
 * The tab a writer's page or a work is stacked in. Both tabs host their own
 * copy of those pages so the tab bar stays beneath them, and every link out
 * of one must stay in the same tab: a work opened from Home leads to the
 * writer's page in Home, not a jump across to Writers.
 */
export type ReaderTab = 'home' | 'writers';

export type ReaderRoutes = {
  /** The tab's own first screen: the feed or the gallery. */
  root: Href;
  writer: (slug: string) => Href;
  work: (slug: string, id: string) => Href;
};

const HOME: ReaderRoutes = {
  root: '/' as Href,
  writer: (slug) => `/writer/${slug}` as Href,
  work: (slug, id) => `/work/${slug}/${id}` as Href,
};

const WRITERS: ReaderRoutes = {
  root: '/writers' as Href,
  writer: (slug) => `/writers/${slug}` as Href,
  work: (slug, id) => `/writers/${slug}/${id}` as Href,
};

export function readerRoutes(tab: ReaderTab): ReaderRoutes {
  return tab === 'writers' ? WRITERS : HOME;
}
