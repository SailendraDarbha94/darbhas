"use client";

import { useState } from "react";
import { isAuthApiError } from "@supabase/supabase-js";
import { DELETION_GRACE_DAYS, type DeletionStatus } from "@darbha/types";
import { formatDate } from "@darbha/ui";
import { adminApi, type Me } from "@/lib/api";
import { CONTACT_EMAIL } from "@/lib/contact";
import { getSupabase } from "@/lib/supabase";
import { SITE_DOMAIN, apexUrl } from "@/lib/tenant-host";
import { deletionDueBy, deletionErrorMessage } from "../deletion";
import { useSession } from "../session";
import { useToast } from "../toast";

const inputCls =
  "w-full rounded-lg border border-black/15 bg-white px-4 py-2.5 outline-none focus:border-[#b0713b]";

// Absolute: the public page lives on the apex, and admin.<domain> would rewrite a bare path.
const DELETE_ACCOUNT_URL = `${apexUrl()}/delete-account`;

interface FieldErrors {
  current?: string;
  next?: string;
  confirm?: string;
}

/** A request/cancel response, with the `me` that was current when it was asked. */
interface DeletionAnswer {
  basis: Me | null;
  status: DeletionStatus;
}

export default function SettingsPage() {
  const { session, token, me, meError, refreshMe } = useSession();
  const toast = useToast();
  const email = session?.user.email ?? "";

  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  // This tab's last request/cancel answer, pinned to the `me` it was asked
  // against: it covers the gap until /tenants/me is fetched again (or if that
  // refetch fails), and any newer `me` wins — as in the app.
  const [answer, setAnswer] = useState<DeletionAnswer | null>(null);
  const [deletionBusy, setDeletionBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const answered = answer && answer.basis === me ? answer.status : null;
  const requestedAt = answered ? answered.deletionRequestedAt : (me?.deletionRequestedAt ?? null);
  const pending = requestedAt
    ? { requestedAt, dueBy: answered?.dueBy ?? deletionDueBy(requestedAt) }
    : null;
  // An API from before account deletion leaves the field out entirely; until
  // it's updated, only the email route works.
  const deletionSupported = me?.deletionRequestedAt !== undefined;
  const slug = me?.tenant?.slug ?? null;
  // A shared site stays for the other writer, so deleting removes only the
  // login and application. An older API leaves siteShared out: not shared.
  const sharedSlug = slug && me?.siteShared ? slug : null;
  const ownSlug = sharedSlug ? null : slug;

  async function onChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const current = String(form.get("current") || "");
    const next = String(form.get("next") || "");
    const confirm = String(form.get("confirm") || "");

    const fieldErrors: FieldErrors = {};
    if (next.length < 8) fieldErrors.next = "Use at least 8 characters.";
    if (confirm !== next) fieldErrors.confirm = "Passwords don't match.";
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setBusy(true);
    const supabase = getSupabase();

    // Verify the current password before changing anything — protects an
    // unattended logged-in session on a shared family computer.
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: current,
    });
    if (verifyError) {
      // Only a real credential failure blames the password — rate limits and
      // network drops would otherwise masquerade as "wrong password".
      if (isAuthApiError(verifyError) && verifyError.code === "invalid_credentials") {
        setErrors({ current: "That doesn't match your current password." });
      } else {
        toast.error("Couldn't verify your password right now — try again in a moment.");
      }
      setBusy(false);
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) {
      if (
        isAuthApiError(error) &&
        (error.code === "same_password" || error.code === "weak_password")
      ) {
        setErrors({ next: error.message });
      } else {
        toast.error(error.message);
      }
    } else {
      toast.success("Password changed");
      formEl.reset();
    }
    setBusy(false);
  }

  async function onRequestDeletion() {
    if (!token) return;
    const site = ownSlug ? `, your site at ${ownSlug}.${SITE_DOMAIN}` : "";
    const ok = window.confirm(
      `Request account deletion?\n\nYour login${site} and your application will be deleted ` +
        `within ${DELETION_GRACE_DAYS} days. You can cancel until then.`,
    );
    if (!ok) return;
    const basis = me;
    setDeletionBusy(true);
    try {
      const status = await adminApi.requestDeletion(token);
      setAnswer({ basis, status });
      const due = status.dueBy ?? deletionDueBy(new Date().toISOString());
      toast.success(`Deletion requested. You can cancel until ${formatDate(due)}.`);
      void refreshMe();
    } catch (e) {
      toast.error(deletionErrorMessage(e));
    } finally {
      setDeletionBusy(false);
    }
  }

  async function onCancelDeletion() {
    if (!token) return;
    const basis = me;
    setDeletionBusy(true);
    try {
      setAnswer({ basis, status: await adminApi.cancelDeletion(token) });
      toast.success("Deletion request cancelled.");
      void refreshMe();
    } catch (e) {
      toast.error(deletionErrorMessage(e));
    } finally {
      setDeletionBusy(false);
    }
  }

  async function onRecheck() {
    setChecking(true);
    await refreshMe();
    setChecking(false);
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-serif)] text-3xl">Settings</h1>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#b0713b]">
            Account
          </h2>
          <p className="mt-3 text-sm text-[#7d7468]">
            Signed in as <span className="font-medium text-[#2b2620]">{email}</span>
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#b0713b]">
            Change password
          </h2>
          <form onSubmit={(e) => void onChangePassword(e)} className="mt-4 max-w-sm space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Current password</span>
              <input
                name="current"
                type="password"
                required
                autoComplete="current-password"
                className={inputCls}
                aria-invalid={!!errors.current}
                aria-describedby={errors.current ? "current-error" : undefined}
              />
              {errors.current ? (
                <p id="current-error" role="alert" className="mt-1 text-sm text-red-700">
                  {errors.current}
                </p>
              ) : null}
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">New password</span>
              <input
                name="next"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={inputCls}
                aria-invalid={!!errors.next}
                aria-describedby={errors.next ? "next-error" : undefined}
              />
              {errors.next ? (
                <p id="next-error" role="alert" className="mt-1 text-sm text-red-700">
                  {errors.next}
                </p>
              ) : null}
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Confirm new password</span>
              <input
                name="confirm"
                type="password"
                required
                autoComplete="new-password"
                className={inputCls}
                aria-invalid={!!errors.confirm}
                aria-describedby={errors.confirm ? "confirm-error" : undefined}
              />
              {errors.confirm ? (
                <p id="confirm-error" role="alert" className="mt-1 text-sm text-red-700">
                  {errors.confirm}
                </p>
              ) : null}
            </label>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#b0713b] px-5 py-2.5 font-semibold text-white hover:bg-[#9a6233] disabled:opacity-60"
            >
              {busy ? "Changing…" : "Change password"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#b0713b]">
            Delete account
          </h2>
          {!me && meError ? (
            <>
              <p className="mt-3 max-w-prose text-sm leading-relaxed text-[#7d7468]">
                Couldn&apos;t reach {SITE_DOMAIN} to check what deleting would remove. Check your
                connection and try again.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void onRecheck()}
                  className="rounded-lg border border-black/15 px-5 py-2.5 font-semibold hover:bg-black/5 disabled:opacity-60"
                >
                  {checking ? "Checking…" : "Try again"}
                </button>
                <a href={DELETE_ACCOUNT_URL} className="text-sm text-[#b0713b] hover:underline">
                  Other ways to delete your account
                </a>
              </div>
            </>
          ) : !me ? (
            <p className="mt-3 text-sm text-[#7d7468]">Loading&hellip;</p>
          ) : !deletionSupported ? (
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-[#7d7468]">
              Deleting your account from here isn&apos;t available yet. To ask for it now, write
              to{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#b0713b] hover:underline">
                {CONTACT_EMAIL}
              </a>{" "}
              from the address you sign in with, or see{" "}
              <a href={DELETE_ACCOUNT_URL} className="text-[#b0713b] hover:underline">
                other ways to delete your account
              </a>
              .
            </p>
          ) : (
            <>
              <div className="mt-3 max-w-prose space-y-2 text-sm leading-relaxed text-[#7d7468]">
                {pending ? (
                  <p className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">
                    Deletion requested on {formatDate(pending.requestedAt)}. Your account will be
                    deleted by {formatDate(pending.dueBy)}.
                  </p>
                ) : ownSlug ? (
                  <p>
                    Deleting your account removes your login, your site at{" "}
                    <span className="font-medium text-[#2b2620]">
                      {ownSlug}.{SITE_DOMAIN}
                    </span>{" "}
                    with everything published on it, and the application you sent us. The family
                    admin completes it within {DELETION_GRACE_DAYS} days — until then you can
                    change your mind here. Want to keep your writing? Copy it somewhere safe first.
                  </p>
                ) : (
                  <p>
                    Deleting your account removes your login and the application you sent us. The
                    family admin completes it within {DELETION_GRACE_DAYS} days — until then you
                    can change your mind here.
                    {sharedSlug ? (
                      <>
                        {" "}
                        Your site at{" "}
                        <span className="font-medium text-[#2b2620]">
                          {sharedSlug}.{SITE_DOMAIN}
                        </span>{" "}
                        stays, because another writer shares it.
                      </>
                    ) : null}
                  </p>
                )}
                {me.role === "admin" ? (
                  <p>
                    You&apos;re an admin: another admin completes this, and the last admin
                    can&apos;t be deleted.
                  </p>
                ) : null}
              </div>
              {pending ? (
                <button
                  type="button"
                  disabled={deletionBusy}
                  onClick={() => void onCancelDeletion()}
                  className="mt-4 rounded-lg border border-black/15 px-5 py-2.5 font-semibold hover:bg-black/5 disabled:opacity-60"
                >
                  {deletionBusy ? "Cancelling…" : "Cancel deletion request"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deletionBusy}
                  onClick={() => void onRequestDeletion()}
                  className="mt-4 rounded-lg border border-red-300 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  {deletionBusy ? "Requesting…" : "Delete my account"}
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
