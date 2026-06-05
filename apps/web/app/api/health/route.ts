import { NextResponse } from "next/server";
import { prisma } from "@repo/shared";

// Unauthenticated health check (also handy for deploy probes). Confirms the
// web app can reach Postgres + load the Prisma engine. Returns counts only.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [discoveries, polledAgents, runs] = await Promise.all([
      prisma.discovery.count(),
      prisma.polledAgent.count(),
      prisma.scrapeRun.count(),
    ]);
    return NextResponse.json({ ok: true, discoveries, polledAgents, runs });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
