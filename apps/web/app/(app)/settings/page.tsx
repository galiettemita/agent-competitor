"use client";

import useSWR from "swr";
import { useState } from "react";
import { SOURCE_LABELS, timeAgo } from "@/lib/format";
import type { PolledAgentDTO } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function Settings() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted">
          Choose which Sequentum agents to poll and tune the cadence.
        </p>
      </div>
      <AgentsPanel />
      <CadencePanel />
    </div>
  );
}

function AgentsPanel() {
  const { data, mutate } = useSWR<{ agents: PolledAgentDTO[] }>(
    "/api/agents",
    fetcher,
  );
  const [syncing, setSyncing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const agents = data?.agents ?? [];

  async function sync() {
    setSyncing(true);
    setErr(null);
    const res = await fetch("/api/agents", { method: "POST" });
    const body = await res.json();
    if (!res.ok) setErr(body.error ?? "Sync failed.");
    setSyncing(false);
    mutate();
  }

  async function patch(id: string, patch: Partial<PolledAgentDTO>) {
    mutate(
      (cur) =>
        cur && {
          agents: cur.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        },
      false,
    );
    await fetch(`/api/agents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    mutate();
  }

  return (
    <section className="rounded-xl border border-edge bg-panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-medium">Sequentum agents</h2>
          <p className="text-sm text-muted">
            Enable an agent to include its source in each polling cycle.
          </p>
        </div>
        <button
          onClick={sync}
          disabled={syncing}
          className="rounded-md border border-edge px-3 py-1.5 text-sm text-muted transition hover:text-gray-100 disabled:opacity-50"
        >
          {syncing ? "Syncing…" : "Sync from Sequentum"}
        </button>
      </div>

      {err && (
        <div className="mb-3 rounded-md border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-400">
          {err}
        </div>
      )}

      {agents.length === 0 ? (
        <p className="rounded-md border border-dashed border-edge p-6 text-center text-sm text-muted">
          No agents known yet. Build scraping agents in Sequentum Cloud, then
          “Sync from Sequentum”.
        </p>
      ) : (
        <ul className="divide-y divide-edge">
          {agents.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-3">
              <input
                type="checkbox"
                checked={a.enabled}
                onChange={(e) => patch(a.id, { enabled: e.target.checked })}
                className="h-4 w-4 accent-emerald-400"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm">{a.name}</div>
                <div className="text-xs text-muted">
                  {a.lastPolledAt
                    ? `last polled ${timeAgo(a.lastPolledAt)}`
                    : "never polled"}
                </div>
              </div>
              <select
                value={a.sourceLabel}
                onChange={(e) => patch(a.id, { sourceLabel: e.target.value })}
                className="rounded-md border border-edge bg-ink px-2 py-1 text-xs"
              >
                {Object.entries(SOURCE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CadencePanel() {
  const { data, mutate } = useSWR<{
    setting: { pollCron: string; confidenceThreshold: number };
  }>("/api/settings", fetcher);
  const [saved, setSaved] = useState(false);
  const setting = data?.setting;

  async function save(patch: Record<string, unknown>) {
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    mutate();
  }

  if (!setting) return null;

  return (
    <section className="rounded-xl border border-edge bg-panel p-5">
      <h2 className="mb-1 font-medium">Cadence & filtering</h2>
      <p className="mb-4 text-sm text-muted">
        Changes apply on the worker’s next restart (cron) and immediately for the
        confidence threshold.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-muted">Poll schedule (cron)</span>
          <input
            defaultValue={setting.pollCron}
            onBlur={(e) => save({ pollCron: e.target.value })}
            className="w-full rounded-md border border-edge bg-ink px-3 py-1.5"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted">
            Confidence threshold ({setting.confidenceThreshold})
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            defaultValue={setting.confidenceThreshold}
            onMouseUp={(e) =>
              save({
                confidenceThreshold: Number(
                  (e.target as HTMLInputElement).value,
                ),
              })
            }
            className="w-full accent-emerald-400"
          />
        </label>
      </div>
      {saved && <p className="mt-3 text-xs text-accent">Saved.</p>}
    </section>
  );
}
