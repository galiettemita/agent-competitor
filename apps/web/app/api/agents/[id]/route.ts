import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/shared";

// Toggle enabled / fix the source label for a polled agent.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  const data: { enabled?: boolean; sourceLabel?: string } = {};
  if (typeof body.enabled === "boolean") data.enabled = body.enabled;
  if (typeof body.sourceLabel === "string") data.sourceLabel = body.sourceLabel;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "nothing to update" }, { status: 400 });
  }

  const agent = await prisma.polledAgent.update({ where: { id }, data });
  return NextResponse.json({ agent });
}
