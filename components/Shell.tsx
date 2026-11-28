"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { actions, useStore } from "@/lib/store";
import { Assistant } from "./Assistant";
import { cx } from "./ui";

const NAV: { href: string; label: string; short?: string }[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/past-papers", label: "Past papers", short: "Papers" },
  { href: "/practice", label: "Practice" },
  { href: "/plan", label: "Plan" },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="relative grid h-7 w-7 place-items-center rounded-full border-2 border-ink">
        <span className="h-2.5 w-2.5 rounded-full bg-pen" />
      </span>
      <span className="text-[17px] max-[400px]:sr-only">WeakSpot</span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const s = useStore();
  const ready = Boolean(s?.db.profile);
  const isDemo = s?.account === "demo";

  return (
    <>
      {isDemo && (
        <div className="bg-ink text-white" role="note" aria-label="Demo account">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-4 py-2.5 text-center text-sm sm:px-6">
            <span className="rounded-md bg-pen px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">Demo account</span>
            <span className="text-white/85">
              You&apos;re exploring a sample O Level student: 4 subjects and 2 weeks of history.
            </span>
            <button
              className="font-semibold underline underline-offset-4 hover:text-white/80"
              onClick={() => {
                actions.switchAccount("me");
                router.push("/");
              }}
            >
              Set up your own →
            </button>
          </div>
        </div>
      )}
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-4 sm:px-6">
          <Logo />
          {s && (
            <nav className="ml-auto flex min-w-0 items-center gap-0.5 overflow-x-auto sm:ml-8" aria-label="Main">
              {(ready ? NAV : NAV.filter((n) => n.href === "/past-papers")).map((n) => {
                const active = pathname.startsWith(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={cx("shrink-0 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors sm:px-3", active ? "bg-wash text-ink" : "text-muted hover:text-ink")}
                  >
                    {n.short ? (
                      <>
                        <span className="sm:hidden">{n.short}</span>
                        <span className="hidden sm:inline">{n.label}</span>
                      </>
                    ) : (
                      n.label
                    )}
                  </Link>
                );
              })}
            </nav>
          )}
          {s && !isDemo && ready && (
            <button
              className="ml-2 hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink sm:block"
              onClick={() => {
                if (!confirm("Start over? This deletes your subjects and answers on this device.")) return;
                actions.resetAccount();
                router.push("/");
              }}
            >
              Start over
            </button>
          )}
          {s && !isDemo && (
            <button
              className={cx("hidden rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink sm:block", ready ? "ml-4" : "ml-auto")}
              onClick={() => {
                actions.switchAccount("demo");
                router.push("/dashboard");
              }}
            >
              Open demo account
            </button>
          )}
        </div>
      </header>
      {children}
      {/* room so the Professor Paws button never covers the last buttons on a page */}
      <div className="pb-28" aria-hidden />
      <Assistant />
    </>
  );
}
