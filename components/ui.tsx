import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { Band } from "@/lib/types";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function Card({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    // Default padding unless the caller sets its own (two padding classes would fight over CSS order).
    <section className={cx("rounded-2xl border border-line bg-card", !/(^|s)p-d/.test(className ?? "") && "p-5 sm:p-6", className)} {...rest}>
      {children}
    </section>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-[11px] font-semibold uppercase tracking-[0.14em] text-muted", className)}>{children}</p>;
}

type Variant = "primary" | "secondary" | "ghost" | "pen";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-black disabled:bg-faint",
  secondary: "border border-line bg-card text-ink hover:border-ink/40 disabled:text-faint",
  ghost: "text-muted hover:text-ink hover:bg-wash",
  pen: "bg-pen text-white hover:brightness-95 disabled:opacity-50",
};
const base = "inline-flex items-center justify-center gap-2 rounded-xl px-4 h-11 text-sm font-semibold transition-colors disabled:cursor-not-allowed select-none";

export function Button({ variant = "primary", className, ...rest }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type="button" className={cx(base, variants[variant], className)} {...rest} />;
}

export function ButtonLink({ variant = "primary", className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(base, variants[variant], className)} {...rest} />;
}

export const BAND_META: Record<Band, { label: string; text: string; bg: string; dot: string }> = {
  strong: { label: "Strong", text: "text-strong", bg: "bg-strong-wash", dot: "bg-strong" },
  shaky: { label: "Shaky", text: "text-shaky", bg: "bg-shaky-wash", dot: "bg-shaky" },
  weak: { label: "Weak", text: "text-weak", bg: "bg-weak-wash", dot: "bg-weak" },
  untested: { label: "Untested", text: "text-muted", bg: "bg-wash", dot: "bg-faint" },
};

export function BandPill({ band, className }: { band: Band; className?: string }) {
  const m = BAND_META[band];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold", m.bg, m.text, className)}>
      <span className={cx("h-1.5 w-1.5 rounded-full", m.dot)} />
      {m.label}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-2xl bg-wash", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Skeleton className="mb-4 h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    </div>
  );
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cx("mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10", className)}>{children}</main>;
}
