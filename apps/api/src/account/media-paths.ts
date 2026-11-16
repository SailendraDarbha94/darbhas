/**
 * Pure helpers for finding which photos in the Supabase Storage bucket an
 * account deletion may remove. No database or network here, so the rules can
 * be exercised on their own.
 *
 * Rows only ever hold public URLs (supabase-js `getPublicUrl`, which runs the
 * path through encodeURI), so a URL's bucket path is everything after the
 * public-bucket marker, minus any query or hash, decoded.
 */

/** The public bucket every client upload goes to (packages/db/supabase/setup.sql). */
export const MEDIA_BUCKET = "media";

const PUBLIC_MARKER = `/storage/v1/object/public/${MEDIA_BUCKET}/`;

/** Ends a URL embedded in Markdown or HTML: whitespace, quotes, brackets, angle brackets, backticks. */
const URL_END = /[\s"'`<>()[\]{}]/;

/** Sentence punctuation after a bare URL ("see https://…/a.jpg.") belongs to the sentence. */
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

/** Bucket path of a public `media` URL, e.g. "covers/1f0c….jpg"; null for anything else. */
export function mediaPathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const at = url.indexOf(PUBLIC_MARKER);
  if (at === -1) return null;
  const raw = url.slice(at + PUBLIC_MARKER.length).split(/[?#]/, 1)[0].trim();
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    // A stray "%" that isn't an escape: the stored text is the best guess.
    return raw;
  }
}

/** Every `media` bucket path linked from free text (a work's Markdown body), in order of appearance. */
export function mediaPathsInText(text: string | null | undefined): string[] {
  if (!text) return [];
  const paths: string[] = [];
  let from = 0;
  for (;;) {
    const at = text.indexOf(PUBLIC_MARKER, from);
    if (at === -1) break;
    let end = at + PUBLIC_MARKER.length;
    while (end < text.length && !URL_END.test(text[end])) end++;
    const path = mediaPathFromUrl(text.slice(at, end).replace(TRAILING_PUNCTUATION, ""));
    if (path) paths.push(path);
    from = end;
  }
  return paths;
}

/**
 * Every `media` bucket path in a JSON value (a work's `media` field:
 * `{ images?, audio?, video? }` URL arrays). Walks any shape, so an
 * unexpected nesting still counts.
 */
export function mediaPathsInJson(value: unknown): string[] {
  if (typeof value === "string") {
    const path = mediaPathFromUrl(value);
    return path ? [path] : [];
  }
  if (Array.isArray(value)) return value.flatMap(mediaPathsInJson);
  if (value && typeof value === "object") return Object.values(value).flatMap(mediaPathsInJson);
  return [];
}

/** Paths a tenant row points at: its avatar. */
export function mediaPathsOfTenant(tenant: { avatarUrl: string | null }): string[] {
  const path = mediaPathFromUrl(tenant.avatarUrl);
  return path ? [path] : [];
}

/** Paths a work row points at: its cover, its media JSON and photos linked from its body. */
export function mediaPathsOfWork(work: {
  coverUrl: string | null;
  media: unknown;
  body: string | null;
}): string[] {
  const cover = mediaPathFromUrl(work.coverUrl);
  return [...(cover ? [cover] : []), ...mediaPathsInJson(work.media), ...mediaPathsInText(work.body)];
}

/**
 * What a deletion may remove: each candidate (the person's uploads, plus
 * everything their deleted site pointed at) that no surviving tenant or work
 * still points at. A photo shared with someone who stays, stays. De-duplicated
 * and sorted, so retries send the same list.
 */
export function pathsToDelete(candidates: Iterable<string>, stillReferenced: Iterable<string>): string[] {
  const keep = new Set(stillReferenced);
  return [...new Set(candidates)].filter((path) => !keep.has(path)).sort();
}

/** Splits a list into runs of at most `size` (Storage takes at most 100 prefixes per call here). */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const runs: T[][] = [];
  for (let i = 0; i < items.length; i += size) runs.push(items.slice(i, i + size));
  return runs;
}
