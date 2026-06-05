import { NextRequest, NextResponse } from "next/server";
import { prisma, Prisma } from "@repo/shared";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status");
  const source = sp.get("source");
  const category = sp.get("category");
  const q = sp.get("q")?.trim();

  const where: Prisma.DiscoveryWhereInput = {};
  if (status) where.status = status as Prisma.DiscoveryWhereInput["status"];
  if (source) where.source = source;
  if (category)
    where.category = category as Prisma.DiscoveryWhereInput["category"];
  if (q) {
    where.OR = [
      { companyName: { contains: q, mode: "insensitive" } },
      { productName: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }

  const discoveries = await prisma.discovery.findMany({
    where,
    orderBy: { discoveredAt: "desc" },
    take: 200,
  });

  return NextResponse.json({ discoveries });
}
