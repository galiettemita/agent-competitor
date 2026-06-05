import { NextResponse } from "next/server";

// Web and worker run as separate processes. "Run now" forwards to the worker's
// lightweight trigger endpoint (see apps/worker/src/trigger-server.ts).
const WORKER_TRIGGER_URL =
  process.env.WORKER_TRIGGER_URL ?? "http://localhost:8787/trigger";

export async function POST() {
  try {
    const res = await fetch(WORKER_TRIGGER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        { error: body.error ?? `worker responded ${res.status}` },
        { status: 502 },
      );
    }
    return NextResponse.json(body);
  } catch {
    return NextResponse.json(
      {
        error:
          "Could not reach the worker. Make sure the worker process is running and WORKER_TRIGGER_URL is set.",
      },
      { status: 502 },
    );
  }
}
