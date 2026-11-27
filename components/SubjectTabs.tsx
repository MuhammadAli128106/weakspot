"use client";

import { SUBJECT_BY_ID } from "@/lib/catalog";
import { actions } from "@/lib/store";
import type { SubjectId } from "@/lib/types";
import { cx } from "./ui";

/** Compact subject switcher for pages that work on one subject at a time. */
export function SubjectTabs({ subjects, active, onPick = actions.setActive }: { subjects: SubjectId[]; active: SubjectId; onPick?: (s: SubjectId) => void }) {
  if (subjects.length < 2) return null;
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Subject">
      {subjects.map((id) => {
        const sub = SUBJECT_BY_ID[id];
        const on = id === active;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={on}
            onClick={() => onPick(id)}
            className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", on ? "border-ink bg-ink text-white" : "border-line bg-card text-muted hover:text-ink")}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: sub.color }} />
            {sub.name}
          </button>
        );
      })}
    </div>
  );
}
