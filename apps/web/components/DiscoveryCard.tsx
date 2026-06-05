"use client";

import { CATEGORY_LABELS, SOURCE_LABELS, timeAgo } from "@/lib/format";
import type { DiscoveryDTO } from "@/lib/types";

export function DiscoveryCard({
  d,
  onStatus,
}: {
  d: DiscoveryDTO;
  onStatus: (id: string, status: DiscoveryDTO["status"]) => void;
}) {
  return (
    <article className="rounded-xl border border-edge bg-panel p-4 transition hover:border-muted/50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-base font-semibold">
              {d.companyName}
            </h3>
            {d.productName && (
              <span className="truncate text-sm text-muted">
                · {d.productName}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-gray-300">
            {d.description}
          </p>
        </div>
        <span
          className="shrink-0 rounded-md border border-edge px-2 py-0.5 text-xs text-muted"
          title="Classifier confidence"
        >
          {Math.round(d.confidence * 100)}%
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <Badge>{CATEGORY_LABELS[d.category] ?? d.category}</Badge>
        <Badge tone="source">{SOURCE_LABELS[d.source] ?? d.source}</Badge>
        {d.tags.slice(0, 4).map((t) => (
          <span key={t} className="text-muted">
            #{t}
          </span>
        ))}
        <span className="ml-auto text-muted">{timeAgo(d.discoveredAt)}</span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-edge pt-3 text-xs">
        <a
          href={d.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="text-accent hover:underline"
        >
          View source ↗
        </a>
        <div className="flex items-center gap-1">
          {(["NEW", "REVIEWED", "ARCHIVED"] as const).map((s) => (
            <button
              key={s}
              onClick={() => onStatus(d.id, s)}
              className={`rounded px-2 py-1 transition ${
                d.status === s
                  ? "bg-edge text-gray-100"
                  : "text-muted hover:text-gray-100"
              }`}
            >
              {s.toLowerCase()}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

function Badge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone?: "source";
}) {
  return (
    <span
      className={`rounded-md px-2 py-0.5 ${
        tone === "source"
          ? "bg-edge text-gray-200"
          : "bg-accent/10 text-accent"
      }`}
    >
      {children}
    </span>
  );
}
