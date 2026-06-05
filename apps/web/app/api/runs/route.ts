import { NextResponse } from "next/server";
import { prisma } from "@repo/shared";

export const dynamic = "force-dynamic";

export async function GET() {
  const runs = await prisma.scrapeRun.findMany({
    orderBy: { startedAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ runs });
}
