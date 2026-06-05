import { NextResponse } from "next/server";
import { prisma, listAgents } from "@repo/shared";

export const dynamic = "force-dynamic";

// List the PolledAgents the worker knows about.
export async function GET() {
  const agents = await prisma.polledAgent.findMany({
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ agents });
}

// Sync from Sequentum: discover agents via the Cloud API and upsert any new
// ones (disabled by default). POST /api/agents
export async function POST() {
  try {
    const remote = await listAgents();
    let added = 0;
    for (const a of remote) {
      const res = await prisma.polledAgent.upsert({
        where: { sequentumAgentId: a.id },
        update: { name: a.name ?? a.id },
        create: {
          sequentumAgentId: a.id,
          name: a.name ?? a.id,
          sourceLabel: "other",
          enabled: false,
        },
      });
      if (res) added++;
    }
    const agents = await prisma.polledAgent.findMany({
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ synced: remote.length, agents });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
