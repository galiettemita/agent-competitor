"use client";

import useSWR from "swr";
import { useMemo, useState } from "react";
import { DiscoveryCard } from "@/components/DiscoveryCard";
import { CATEGORY_LABELS, SOURCE_LABELS } from "@/lib/format";
import type { DiscoveryDTO } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function Dashboard() {
  const [status, setStatus] = useState("NEW");
  const [source, setSource] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (source) params.set("source", source);
  if (category) params.set("category", category);
  if (q) params.set("q", q);

  const { data, isLoading, mutate } = useSWR<{ discoveries: DiscoveryDTO[] }>(
    `/api/discoveries?${params.toString()}`,
    fetcher,
    { refreshInterval: 30_000 }, // auto-refresh every 30s
  );
  const { data: settingData } = useSWR<{ setting: { paused: boolean } }>(
    "/api/settings",
    fetcher,
    { refreshInterval: 30_000 },
  );

  const discoveries = data?.discoveries ?? [];
  const paused = settingData?.setting?.paused ?? false;

  async function setStatusFor(id: string, next: DiscoveryDTO["status"]) {
    // Optimistic update.
    mutate(
      (cur) =>
        cur && {
          discoveries: cur.discoveries.map((d) =>
            d.id === id ? { ...d, status: next } : d,
          ),
        },
      false,
    );
    await fetch(`/api/discoveries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    mutate();
  }

  const sources = useMemo(() => Object.entries(SOURCE_LABELS), []);
  const categories = useMemo(() => Object.entries(CATEGORY_LABELS), []);

  return (
    <div>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            Discoveries
            {paused && (
              <a
                href="/runs"
                title="The worker is paused — no automatic cycles. Click to manage."
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/20"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
                Paused
              </a>
            )}
          </h1>
          <p className="text-sm text-muted">
            Newly emerging personal AI assistant companies · auto-refreshes
          </p>
        </div>
        <span className="text-sm text-muted">{discoveries.length} shown</span>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Select value={status} onChange={setStatus} label="Status">
          <option value="">All statuses</option>
          <option value="NEW">New</option>
          <option value="REVIEWED">Reviewed</option>
          <option value="ARCHIVED">Archived</option>
        </Select>
        <Select value={source} onChange={setSource} label="Source">
          <option value="">All sources</option>
          {sources.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select value={category} onChange={setCategory} label="Category">
          <option value="">All categories</option>
          {categories.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search…"
          className="ml-auto w-48 rounded-md border border-edge bg-panel px-3 py-1.5 text-sm outline-none focus:border-muted"
        />
      </div>

      {isLoading && !data ? (
        <Empty>Loading…</Empty>
      ) : discoveries.length === 0 ? (
        <Empty>
          No discoveries yet. Enable Sequentum agents in{" "}
          <a href="/settings" className="text-accent hover:underline">
            Settings
          </a>{" "}
          and let the worker run a cycle.
        </Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {discoveries.map((d) => (
            <DiscoveryCard key={d.id} d={d} onStatus={setStatusFor} />
          ))}
        </div>
      )}
    </div>
  );
}

function Select({
  value,
  onChange,
  label,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-edge bg-panel px-3 py-1.5 text-sm text-gray-200 outline-none focus:border-muted"
    >
      {children}
    </select>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-edge p-10 text-center text-sm text-muted">
      {children}
    </div>
  );
}
