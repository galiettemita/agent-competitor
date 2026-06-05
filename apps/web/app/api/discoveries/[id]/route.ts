import { NextRequest, NextResponse } from "next/server";
import { prisma, DiscoveryStatus } from "@repo/shared";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const status = body.status as keyof typeof DiscoveryStatus | undefined;

  if (!status || !(status in DiscoveryStatus)) {
    return NextResponse.json({ error: "invalid status" }, { status: 400 });
  }

  const updated = await prisma.discovery.update({
    where: { id },
    data: { status: DiscoveryStatus[status] },
  });
  return NextResponse.json({ discovery: updated });
}
