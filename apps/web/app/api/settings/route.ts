import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/shared";

export const dynamic = "force-dynamic";

const DEFAULTS = {
  pollCron: process.env.POLL_CRON ?? "*/20 * * * *",
  confidenceThreshold: Number(process.env.CONFIDENCE_THRESHOLD ?? "0.6"),
  classifierPrompt: null as string | null,
  paused: false,
};

async function getOrCreate() {
  return prisma.appSetting.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ...DEFAULTS },
  });
}

export async function GET() {
  const setting = await getOrCreate();
  return NextResponse.json({ setting });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const data: {
    pollCron?: string;
    confidenceThreshold?: number;
    classifierPrompt?: string | null;
    paused?: boolean;
  } = {};

  if (typeof body.pollCron === "string") data.pollCron = body.pollCron;
  if (typeof body.confidenceThreshold === "number")
    data.confidenceThreshold = Math.min(1, Math.max(0, body.confidenceThreshold));
  if ("classifierPrompt" in body)
    data.classifierPrompt = body.classifierPrompt || null;
  if (typeof body.paused === "boolean") data.paused = body.paused;

  await getOrCreate();
  const setting = await prisma.appSetting.update({ where: { id: 1 }, data });
  return NextResponse.json({ setting });
}
