/**
 * Shared bits of the account-deletion flow, used by Settings and the admin
 * Deletions page so both say what the app says.
 */

import { DELETION_GRACE_DAYS } from "@darbha/types";
import { ApiError } from "@/lib/api";
import { SITE_DOMAIN } from "@/lib/tenant-host";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The API's dueBy for a request made at `requestedAt`, for callers that only have the date. */
export function deletionDueBy(requestedAt: string): string {
  return new Date(new Date(requestedAt).getTime() + DELETION_GRACE_DAYS * DAY_MS).toISOString();
}

const OFFLINE_MESSAGE = `Couldn't reach ${SITE_DOMAIN} — check your connection and try again.`;
// A dropped connection can't tell us how far a completion got, so it promises nothing.
const COMPLETE_OFFLINE_MESSAGE = `Couldn't reach ${SITE_DOMAIN} — the deletion may not have finished. Check your connection, then look at the list again.`;

/** The API's own message (written for people), or `offline` when the call never reached the API. */
function describe(e: unknown, offline: string): string {
  if (e instanceof ApiError) return e.message;
  // fetch rejects with a TypeError when the network or the API is unreachable.
  if (e instanceof TypeError || !(e instanceof Error)) return offline;
  return e.message;
}

/**
 * Toast text for a failed request or cancel. A call that dropped may still
 * have landed, so it promises nothing; Settings re-reads the status after it.
 * Same words as the app.
 */
export function deletionErrorMessage(e: unknown): string {
  return describe(e, OFFLINE_MESSAGE);
}

/** Toast text for a failed admin completion; the list reloads after it. Same words as the app. */
export function completionErrorMessage(e: unknown): string {
  return describe(e, COMPLETE_OFFLINE_MESSAGE);
}

/** Text for a failed read, such as loading the admin list; same words as the app. */
export function loadErrorMessage(e: unknown): string {
  return describe(e, OFFLINE_MESSAGE);
}
