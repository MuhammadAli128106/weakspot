"use client";

import { useSyncExternalStore } from "react";
import { todayStr } from "./dates";
import { buildDemoSeed } from "./demo-seed";
import type { Attempt, ClassifyResult, MarkResult, Profile, SubjectId } from "./types";

/**
 * Single-user localStorage store. The attempt log is append-only, and every screen derives from it.
 * Two accounts: "me" (the live user) and "demo" (two weeks of seeded history for judges).
 */
export type Account = "me" | "demo";

export interface DB {
  profile: Profile | null;
  attempts: Attempt[];
  /** Subject currently shown on the dashboard / practice pages. */
  active?: SubjectId;
  seededOn?: string;
}

export interface Snapshot {
  account: Account;
  db: DB;
  today: string;
}

// v2: O Level, multi-subject. Older (entry-test) data under v1 is simply ignored.
const PREFIX = "weakspot:v2:";
const K_ACCOUNT = `${PREFIX}account`;
const kDb = (a: Account) => `${PREFIX}db:${a}`;
const K_CLASSIFY = `${PREFIX}classify-cache`;
const K_MARK = `${PREFIX}mark-cache`;

const empty = (): DB => ({ profile: null, attempts: [] });

function read<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private mode: the in-memory snapshot still works for this session */
  }
}

function loadDb(account: Account, today: string): DB {
  const db = read<DB>(kDb(account));
  if (account === "demo" && (!db || db.seededOn !== today)) {
    const seed = buildDemoSeed(today);
    const fresh: DB = { ...seed, active: db?.active ?? "physics", seededOn: today };
    write(kDb("demo"), fresh);
    return fresh;
  }
  return db ?? empty();
}

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function load(): Snapshot {
  const today = todayStr();
  // First-time visitors (e.g. evaluators) start in the demo account; "me" only once someone sets up their own.
  const account = read<Account>(K_ACCOUNT) === "me" ? "me" : "demo";
  return { account, db: loadDb(account, today), today };
}

function emit() {
  listeners.forEach((l) => l());
}

function getSnapshot(): Snapshot {
  if (!snapshot) snapshot = load();
  return snapshot;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith(PREFIX)) {
      snapshot = load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Returns null during server render / prerender. Render a skeleton in that case. */
export function useStore(): Snapshot | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

/** The subject to show: the stored choice if the student takes it, otherwise their first subject. */
export function activeSubject(db: DB): SubjectId | null {
  const subs = db.profile?.subjects ?? [];
  if (!subs.length) return null;
  return db.active && subs.includes(db.active) ? db.active : subs[0];
}

function update(fn: (db: DB) => DB) {
  const s = getSnapshot();
  const db = fn(s.db);
  write(kDb(s.account), db);
  snapshot = { ...s, db };
  emit();
}

export const actions = {
  saveProfile(profile: Profile) {
    update((db) => ({ ...db, profile, active: profile.subjects[0] }));
  },
  setActive(subject: SubjectId) {
    update((db) => ({ ...db, active: subject }));
  },
  appendAttempt(a: Attempt) {
    update((db) => ({ ...db, attempts: [...db.attempts, a] }));
  },
  appendAttempts(list: Attempt[]) {
    update((db) => ({ ...db, attempts: [...db.attempts, ...list] }));
  },
  resetAccount() {
    const s = getSnapshot();
    try {
      localStorage.removeItem(kDb(s.account));
    } catch {}
    snapshot = { ...s, db: loadDb(s.account, s.today) };
    emit();
  },
  switchAccount(account: Account) {
    write(K_ACCOUNT, account);
    const today = todayStr();
    snapshot = { account, db: loadDb(account, today), today };
    emit();
  },
};

/* ---- caches, so repeat demos never wait on the network ---- */

export const classifyKey = (qid: string, chosen: number, reason?: string) => `${qid}|${chosen}|${(reason ?? "").trim().toLowerCase()}`;
export const markKey = (qid: string, answer: string) => `${qid}|${answer.trim().toLowerCase().replace(/\s+/g, " ")}`;

function cacheGet<T>(store: string, key: string): T | null {
  return read<Record<string, T>>(store)?.[key] ?? null;
}
function cacheSet<T>(store: string, key: string, value: T) {
  const all = read<Record<string, T>>(store) ?? {};
  all[key] = value;
  write(store, all);
}

export const getCachedClassification = (key: string) => cacheGet<ClassifyResult>(K_CLASSIFY, key);
export const setCachedClassification = (key: string, v: ClassifyResult) => cacheSet(K_CLASSIFY, key, v);
export const getCachedMark = (key: string) => cacheGet<MarkResult>(K_MARK, key);
export const setCachedMark = (key: string, v: MarkResult) => cacheSet(K_MARK, key, v);
