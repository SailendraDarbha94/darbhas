"use client";

import { useCallback, useEffect, useState } from "react";
import type { DeletionRequest } from "@darbha/types";
import { formatDate } from "@darbha/ui";
import { adminApi } from "@/lib/api";
import { SITE_DOMAIN, tenantUrl } from "@/lib/tenant-host";
import { completionErrorMessage, loadErrorMessage } from "../deletion";
import { useSession } from "../session";
import { useToast } from "../toast";

function displayName(r: DeletionRequest): string {
  return r.tenant?.displayName ?? r.email ?? "Unnamed account";
}

function worksLabel(n: number): string {
  return `${n} ${n === 1 ? "work" : "works"}`;
}

/**
 * Admin list of pending account-deletion requests, oldest first. Completing
 * one deletes the login, photos and application, and the site unless another
 * writer shares it; the API enforces the last-admin rule.
 */
export default function DeletionsPage() {
  const { token, session } = useSession();
  const toast = useToast();
  const [requests, setRequests] = useState<DeletionRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A set, not one id: completions take seconds and an admin can start another meanwhile.
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(() => new Set());

  /**
   * Fetches the list. A failure is kept in `error`, which only replaces the
   * page while there's no list yet; resolves to its text so callers with a
   * list showing can toast it instead.
   */
  const load = useCallback(async (): Promise<string | null> => {
    if (!token) return null;
    try {
      setRequests(await adminApi.listDeletionRequests(token));
      setError(null);
      return null;
    } catch (e) {
      const message = loadErrorMessage(e);
      setError(message);
      return message;
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function complete(r: DeletionRequest) {
    if (!token) return;
    // "Unnamed account" reads fine on a card but not as "Unnamed account's account?".
    const named = r.tenant?.displayName ?? r.email;
    const site =
      r.tenant && !r.siteShared
        ? `, their site ${r.tenant.slug}.${SITE_DOMAIN} and its ${worksLabel(r.tenant.workCount)}`
        : "";
    const ok = window.confirm(
      `${named ? `Delete ${named}'s account?` : "Delete this account?"}\n\n` +
        `This deletes their login${site} and their application. ` +
        "It can't be undone.",
    );
    if (!ok) return;
    setBusyIds((prev) => new Set(prev).add(r.userId));
    try {
      const result = await adminApi.completeDeletion(token, r.userId);
      toast.success(
        result.deletedSite ? "Account deleted. Their site is gone too." : "Account deleted.",
      );
      // Drop the row now, so its button can't be pressed again while the list reloads.
      setRequests((prev) => prev?.filter((x) => x.userId !== r.userId) ?? prev);
      const failed = await load();
      if (failed) toast.error(failed);
    } catch (e) {
      toast.error(completionErrorMessage(e));
      // Show what the server has now: a dropped connection may have let part
      // of it run, and a 409 means the request was already withdrawn.
      void load();
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(r.userId);
        return next;
      });
    }
  }

  if (!requests) {
    return error ? (
      <p className="text-red-700">{error}</p>
    ) : (
      <p className="text-[#7d7468]">Loading&hellip;</p>
    );
  }

  const now = Date.now();

  return (
    <div>
      <h1 className="font-[family-name:var(--font-serif)] text-3xl">Deletion requests</h1>
      <p className="mt-1 text-sm text-[#7d7468]">
        {requests.length > 0 ? `${requests.length} waiting` : "Nothing waiting"}
      </p>

      <div className="mt-8 space-y-4">
        {requests.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="font-semibold">No deletion requests</p>
            <p className="mt-1 text-sm text-[#7d7468]">
              When someone asks for their account to be deleted, it shows up here.
            </p>
          </div>
        ) : (
          requests.map((r) => {
            const overdue = new Date(r.dueBy).getTime() < now;
            // Completing your own request would sign you out mid-way; another admin does it.
            const isSelf = r.userId === session?.user.id;
            const busy = busyIds.has(r.userId);
            return (
              <div key={r.userId} className="rounded-2xl bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">{displayName(r)}</span>
                  {r.email ? (
                    <a
                      href={`mailto:${r.email}`}
                      className="text-sm text-[#7d7468] hover:text-[#b0713b]"
                    >
                      {r.email}
                    </a>
                  ) : null}
                  {r.role === "admin" ? (
                    <span className="rounded-full bg-[#b0713b]/10 px-3 py-0.5 text-xs font-semibold text-[#b0713b]">
                      admin
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-sm text-[#7d7468]">
                  Requested {formatDate(r.requestedAt)} ·{" "}
                  {overdue ? (
                    <span className="font-semibold text-red-700">
                      overdue since {formatDate(r.dueBy)}
                    </span>
                  ) : (
                    <>due {formatDate(r.dueBy)}</>
                  )}
                </p>
                <p className="mt-1 text-sm">
                  {r.tenant ? (
                    <>
                      <a
                        href={tenantUrl(r.tenant.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono font-medium hover:text-[#b0713b]"
                      >
                        {r.tenant.slug}.{SITE_DOMAIN}
                      </a>{" "}
                      <span className="text-[#7d7468]">· {worksLabel(r.tenant.workCount)}</span>
                    </>
                  ) : (
                    <span className="text-[#7d7468]">No site</span>
                  )}
                </p>
                {r.siteShared ? (
                  <p className="mt-1 text-sm text-[#7d7468]">
                    Another writer shares this site — it stays.
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={busy || isSelf}
                    onClick={() => void complete(r)}
                    className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    {busy ? "Deleting…" : "Delete account"}
                  </button>
                  {isSelf ? (
                    <span className="text-sm text-[#7d7468]">
                      This is your own request — another admin completes it.
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
