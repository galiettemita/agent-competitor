"use client";

import useSWR from "swr";
import { useState } from "react";
import { timeAgo } from "@/lib/format";
import type { RunDTO } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function Runs() {
  const { data, mutate } = useSWR<{ runs: RunDTO[] }>("/api/runs", fetcher, {
    refreshInterval: 15_000,
  });
  const { data: settingData, mutate: mutateSetting } = useSWR<{
    setting: { paused: boolean };
  }>("/api/settings", fetcher, { refreshInterval: 15_000 });
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const runs = data?.runs ?? [];
  const paused = settingData?.setting?.paused ?? false;

  async function runNow() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/runs/trigger", { method: "POST" });
      const body = await res.json();
      setMsg(res.ok ? "Cycle triggered." : body.error ?? "Failed to trigger.");
    } catch {
      setMsg("Failed to reach the worker.");
    } finally {
      setBusy(false);
      mutate();
    }
  }

  async function togglePause() {
    const next = !paused;
    setToggling(true);
    setMsg(null);
    // Optimistic — flip the pill immediately.
    mutateSetting(
      (cur) => cur && { setting: { ...cur.setting, paused: next } },
      false,
    );
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: next }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setMsg(body.error ?? "Failed to update worker state.");
      } else {
        setMsg(
          next
            ? "Worker paused — automatic cycles are off."
            : "Worker resumed — automatic cycles will run on schedule.",
        );
      }
    } catch {
      setMsg("Failed to update worker state.");
    } finally {
      setToggling(false);
      mutateSetting();
    }
  }

  return (
    <div>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Scrape runs</h1>
          <p className="text-sm text-muted">
            Per-agent health for each polling cycle.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              paused
                ? "bg-amber-500/10 text-amber-400"
                : "bg-accent/10 text-accent"
            }`}
          >
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                paused ? "bg-amber-400" : "bg-accent"
              }`}
            />
            {paused ? "Worker paused" : "Worker active"}
          </span>
          <button
            onClick={togglePause}
            disabled={toggling}
            className="rounded-md border border-edge px-3 py-1.5 text-sm text-muted transition hover:text-gray-100 disabled:opacity-50"
          >
            {toggling
              ? "Saving…"
              : paused
                ? "Resume worker"
                : "Pause worker"}
          </button>
          <button
            onClick={runNow}
            disabled={busy || paused}
            title={paused ? "Resume the worker to run a cycle" : undefined}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-accent/80 disabled:opacity-50"
          >
            {busy ? "Triggering…" : "Run now"}
          </button>
        </div>
      </div>

      {msg && (
        <div className="mb-4 rounded-md border border-edge bg-panel px-3 py-2 text-sm text-muted">
          {msg}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-edge">
        <table className="w-full text-sm">
          <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-2.5">Agent</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Found</th>
              <th className="px-4 py-2.5">New</th>
              <th className="px-4 py-2.5">Started</th>
              <th className="px-4 py-2.5">Detail</th>
            </tr>
          </thead>
          <tbody>
            {runs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted">
                  No runs yet.
                </td>
              </tr>
            ) : (
              runs.map((r) => (
                <tr key={r.id} className="border-t border-edge">
                  <td className="px-4 py-2.5">
                    {r.sequentumAgentName ?? r.sequentumAgentId}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusPill status={r.status} />
                  </td>
                  <td className="px-4 py-2.5">{r.itemsFound}</td>
                  <td className="px-4 py-2.5 text-accent">{r.newItems}</td>
                  <td className="px-4 py-2.5 text-muted">
                    {timeAgo(r.startedAt)}
                  </td>
                  <td className="max-w-xs truncate px-4 py-2.5 text-muted">
                    {r.error ?? r.summary ?? "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: RunDTO["status"] }) {
  const tone =
    status === "SUCCESS"
      ? "bg-accent/10 text-accent"
      : status === "ERROR"
        ? "bg-red-500/10 text-red-400"
        : "bg-edge text-gray-200";
  return (
    <span className={`rounded px-2 py-0.5 text-xs ${tone}`}>
      {status.toLowerCase()}
    </span>
  );
}
