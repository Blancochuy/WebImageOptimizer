"use client";

import { useMemo } from "react";
import { cn, sortIssues } from "@/lib/utils";
import type { IssueEntry } from "@/lib/types";

function IssueBadge({ level }: { level: IssueEntry["level"] }) {
  const map = {
    error:   "bg-[var(--danger-soft)] text-[var(--danger)]",
    warning: "bg-[var(--warning-soft)] text-[var(--warning)]",
    info:    "bg-[var(--info-soft)] text-[var(--ink-secondary)]",
  } as const;
  return (
    <span className={cn(
      "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em]",
      map[level]
    )}>
      {level}
    </span>
  );
}

interface IssuesPanelProps {
  issues: IssueEntry[];
}

export function IssuesPanel({ issues }: IssuesPanelProps) {
  const sortedIssues = useMemo(() => sortIssues(issues).slice(0, 5), [issues]);

  return (
    <section
      className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8"
      style={{ animationDelay: "160ms" }}
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Incidencias
        </p>
        {issues.length > 5 && (
          <span className="text-[10px] font-medium text-[var(--ink-muted)]">
            +{issues.length - 5} adicionales
          </span>
        )}
      </div>

      {issues.length > 0 ? (
        <div className="space-y-2.5">
          {sortedIssues.map((issue, idx) => (
            <div
              key={idx}
              className="flex flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3.5 transition-all hover:border-[var(--border-strong)]"
            >
              <div className="flex items-center justify-between gap-3">
                <IssueBadge level={issue.level} />
                {issue.filePath && (
                  <span className="truncate text-[10px] font-medium text-[var(--ink-muted)]">
                    {issue.filePath}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                {issue.message}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3.5">
          <svg className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.25" />
            <path d="M5.5 8.5l2 2 3-4" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[13px] text-[var(--ink-muted)]">Sin incidencias</span>
        </div>
      )}
    </section>
  );
}
