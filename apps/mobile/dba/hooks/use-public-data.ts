import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getFeed, getTenantBySlug, getTenants } from '@/lib/api';
import type { FeedTenant, FeedWork, Tenant, TenantWithWorks, Work } from '@/lib/types';

/**
 * Public reads for the reader's side of the app — writers, a writer's page,
 * the home feed — behind one small module-level cache so that going back to
 * a screen paints instantly from memory. Each hook returns the cached value
 * at once (if any) and revalidates it quietly when it is older than
 * STALE_MS; pull-to-refresh always refetches (stale-while-revalidate).
 *
 * Pages stay mounted inside their tab, and the same writer can be open in
 * Home and Writers at once, so every fetch is broadcast to all mounted copies
 * of its key, and a page revalidates when it comes back into focus too.
 */

interface Entry<T> {
  data: T;
  at: number;
}

const cache = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();
const listeners = new Map<string, Set<() => void>>();

/** Cached data older than this is revalidated in the background on mount and on refocus. */
const STALE_MS = 60_000;

function subscribe(key: Key, listener: () => void): () => void {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(key);
  };
}

type Key = `tenants` | `tenant:${string}` | `feed:${number}`;

function fetchFor(key: Key): Promise<unknown> {
  if (key === 'tenants') return getTenants();
  if (key.startsWith('tenant:')) return getTenantBySlug(key.slice('tenant:'.length));
  return getFeed(Number(key.slice('feed:'.length)));
}

function read<T>(key: Key): Entry<T> | undefined {
  return cache.get(key) as Entry<T> | undefined;
}

/** One request per key at a time: two screens asking for the feed share a fetch. */
function load<T>(key: Key): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const p = (fetchFor(key) as Promise<T>)
    .then((data) => {
      cache.set(key, { data, at: Date.now() });
      listeners.get(key)?.forEach((notify) => notify());
      return data;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, p);
  return p;
}

export interface Resource<T> {
  data: T | null;
  /** The last failure. With `data` present it means a refresh failed; the data is still good. */
  error: unknown;
  /** Nothing to show yet and a request is running. */
  loading: boolean;
  /** A refresh is running — the current data stays on screen meanwhile. */
  refreshing: boolean;
  refresh: () => Promise<void>;
}

interface State<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  refreshing: boolean;
}

function initialState<T>(key: Key | null): State<T> {
  const cached = key ? read<T>(key) : undefined;
  return { data: cached?.data ?? null, error: null, loading: Boolean(key) && !cached, refreshing: false };
}

function useResource<T>(key: Key | null): Resource<T> {
  const [state, setState] = useState<State<T>>(() => initialState<T>(key));
  const [boundKey, setBoundKey] = useState(key);
  if (key !== boundKey) {
    // The slug (or window) changed under us: start again from whatever is cached for the new key.
    setBoundKey(key);
    setState(initialState<T>(key));
  }

  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  useEffect(() => {
    if (!key) return;
    const entry = read<T>(key);
    if (entry && Date.now() - entry.at < STALE_MS) return;
    let cancelled = false;
    load<T>(key).then(
      (data) => {
        if (cancelled) return;
        setState({ data, error: null, loading: false, refreshing: false });
      },
      (error: unknown) => {
        if (cancelled) return;
        // A silent revalidation that fails keeps the data it was refreshing.
        setState((s) => ({ ...s, error: s.data ? null : error, loading: false }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Another copy of this key fetched (the same writer open in the other tab,
  // or a pull-to-refresh there): show its result here too.
  useEffect(() => {
    if (!key) return;
    return subscribe(key, () => {
      const entry = read<T>(key);
      if (!entry) return;
      setState((s) => (s.data === entry.data ? s : { ...s, data: entry.data, error: null, loading: false }));
    });
  }, [key]);

  // Coming back to a page left open in a tab: revalidate it quietly if it's stale.
  // The result arrives through the subscription above; a failure keeps what's shown.
  useFocusEffect(
    useCallback(() => {
      if (!key) return;
      const entry = read<T>(key);
      if (!entry || Date.now() - entry.at < STALE_MS) return;
      load<T>(key).catch(() => {});
    }, [key]),
  );

  const refresh = useCallback(async () => {
    if (!key) return;
    setState((s) => ({ ...s, refreshing: true, error: null }));
    try {
      const data = await load<T>(key);
      if (keyRef.current !== key) return;
      setState({ data, error: null, loading: false, refreshing: false });
    } catch (error) {
      if (keyRef.current !== key) return;
      setState((s) => ({ ...s, error, loading: false, refreshing: false }));
    }
  }, [key]);

  return { ...state, refresh };
}

/** Active writers, the featured memorial site first. */
export function useTenants(): Resource<Tenant[]> {
  return useResource<Tenant[]>('tenants');
}

/** A writer with their published works. Pass `undefined` while the slug is unknown. */
export function useTenant(slug: string | undefined): Resource<TenantWithWorks> {
  return useResource<TenantWithWorks>(slug ? `tenant:${slug}` : null);
}

/** Works published in the last `days` days across the family. `enabled: false` holds off the request. */
export function useFeed(days: number, options?: { enabled?: boolean }): Resource<FeedWork[]> {
  return useResource<FeedWork[]>(options?.enabled === false ? null : `feed:${days}`);
}

/* ------------------------------------------------------------------ */
/* Peeks — synchronous reads of whatever is already in memory, so a    */
/* writer's page can wear their palette before their page has loaded. */
/* ------------------------------------------------------------------ */

function cachedFeeds(): FeedWork[] {
  const out: FeedWork[] = [];
  for (const [key, entry] of cache) {
    if (key.startsWith('feed:')) out.push(...(entry.data as FeedWork[]));
  }
  return out;
}

/** The writer's basics from any cache — their full page, the gallery, or a feed card. */
export function peekTenant(slug: string): Tenant | FeedTenant | null {
  const full = read<TenantWithWorks>(`tenant:${slug}`);
  if (full) return full.data;
  const listed = read<Tenant[]>('tenants')?.data.find((t) => t.slug === slug);
  if (listed) return listed;
  return cachedFeeds().find((w) => w.tenant.slug === slug)?.tenant ?? null;
}

/** A work (and who wrote it) from any cache — a feed card tapped before the writer's page has loaded. */
export function peekWork(slug: string, id: string): { work: Work; tenant: Tenant | FeedTenant } | null {
  const full = read<TenantWithWorks>(`tenant:${slug}`);
  if (full) {
    const work = full.data.works.find((w) => w.id === id);
    return work ? { work, tenant: full.data } : null;
  }
  const item = cachedFeeds().find((w) => w.id === id && w.tenant.slug === slug);
  if (!item) return null;
  const { tenant, ...work } = item;
  return { work, tenant };
}
