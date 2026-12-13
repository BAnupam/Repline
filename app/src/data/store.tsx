/**
 * Data access for screens. Repositories are synchronous; a revision counter re-runs queries
 * after any write made through useMutate(), so every screen stays current.
 */
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

import library from '../../assets/exercises.json';
import type { Ctx } from './context';
import { appCtx, db } from './db';
import migrations from './migrations/migrations';
import { LibraryEntry, seedLibrary } from './repos/exercises';
import { requeueRunning } from './repos/meals';
import { ensureDeviceId, getAllSettings, Settings } from './repos/settings';

interface Store {
  ctx: Ctx;
  rev: number;
  bump: () => void;
}
const StoreContext = createContext<Store | null>(null);

let initialised = false;
/** One-time start-up work after migrations; synchronous and idempotent. */
function initOnce(): true {
  if (!initialised) {
    seedLibrary(appCtx, library as LibraryEntry[]);
    ensureDeviceId(appCtx);
    requeueRunning(appCtx);
    initialised = true;
  }
  return true;
}

export function DataProvider({ children, fallback }: { children: ReactNode; fallback: (state: { error?: Error }) => ReactNode }) {
  const { success, error } = useMigrations(db, migrations);
  const ready = success && initOnce();
  const [rev, setRev] = useState(0);

  const bump = useCallback(() => setRev((r) => r + 1), []);
  const value = useMemo(() => ({ ctx: appCtx, rev, bump }), [rev, bump]);

  if (error || !ready) return <>{fallback({ error })}</>;
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore outside DataProvider');
  return s;
}

/** Run a synchronous repository read; re-runs after writes and when deps change. */
export function useQuery<T>(read: (ctx: Ctx) => T, deps: readonly unknown[]): T {
  const { ctx, rev } = useStore();
  // Deps are primitives (ids, dates, flags); a joined key keeps the dependency list literal.
  const depsKey = deps.map((d) => String(d)).join('\u0000');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(ctx), [ctx, rev, depsKey]);
}

/** Returns a function that runs a write and refreshes every query. */
export function useMutate() {
  const { ctx, bump } = useStore();
  return useCallback(
    <T,>(write: (ctx: Ctx) => T): T => {
      const out = write(ctx);
      bump();
      return out;
    },
    [ctx, bump],
  );
}

/** Refresh queries after a write made outside useMutate (e.g. the AI queue). */
export function useRefresh() {
  return useStore().bump;
}

export function useCtx(): Ctx {
  return useStore().ctx;
}

export function useSettings(): Settings {
  return useQuery(getAllSettings, []);
}
