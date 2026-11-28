"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { actions, useStore } from "@/lib/store";
import { cx } from "./ui";

const NAV: { href: string; label: string; short?: string }[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/practice", label: "Practice" },
  { href: "/plan", label: "Plan" },
  { href: "/past-papers", label: "Past papers", short: "Papers" },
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
        <div className="bg-ink px-4 py-1.5 text-center text-xs text-white/90">
          Viewing the <b className="text-white">demo student</b>: 4 subjects, 2 weeks of seeded history.{" "}
          <button
            className="underline underline-offset-2 hover:text-white"
            onClick={() => {
              actions.switchAccount("me");
              router.push("/");
            }}
          >
            Back to my account
          </button>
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
      <footer className="mx-auto w-full max-w-5xl px-4 pb-8 pt-4 text-xs text-faint sm:px-6">
        WeakSpot · CYE 2026 Innovation Sprint · Practice questions are original; past-paper questions © UCLES. Not affiliated with Cambridge. AI answers and predicted grades are estimates.
      </footer>
    </>
  );
}
