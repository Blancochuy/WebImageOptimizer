"use client";

import { useMemo } from "react";
import { cn, sortIssues } from "@/lib/utils";
import type { IssueEntry } from "@/lib/types";

function IssueBadge({ level }: { level: IssueEntry["level"] }) {
  const map = {
    error:   "text-[var(--danger)]",
    warning: "text-[var(--warning)]",
    info:    "text-[var(--ink-secondary)]",
  } as const;
  
  return (
    <span className={cn(
      "shrink-0 text-[10px] font-bold uppercase tracking-[0.12em]",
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
      className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 backdrop-blur-md"
      style={{ animationDelay: "160ms" }}
    >
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Registro de incidencias
        </p>
        {issues.length > 5 && (
          <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]">
            +{issues.length - 5}
          </span>
        )}
      </div>

      <div className="mt-5">
        {issues.length > 0 ? (
          <ul className="flex flex-col">
            {sortedIssues.map((issue, idx) => (
              <li
                key={idx}
                className="group flex flex-col gap-1.5 border-b border-[var(--border)] py-3.5 first:pt-0 last:border-0 last:pb-0"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <IssueBadge level={issue.level} />
                  {issue.filePath && (
                    <span className="truncate text-[10px] font-medium text-[var(--ink-muted)] transition-colors group-hover:text-[var(--ink-secondary)]">
                      {issue.filePath}
                    </span>
                  )}
                </div>
                <p className="text-[13px] leading-relaxed text-[var(--ink)]">
                  {issue.message}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex h-[100px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-raised)]">
            <p className="text-[12px] font-medium text-[var(--ink-muted)]">
              No se detectaron problemas
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
