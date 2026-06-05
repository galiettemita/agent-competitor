import "./env";
import cron from "node-cron";
import { prisma } from "@repo/shared";
import { env } from "./env";
import { runCycle, seedPolledAgentsIfEmpty, isPaused } from "./orchestrate";
import { startTriggerServer } from "./trigger-server";

const runOnce = process.argv.includes("--once");

async function cycle() {
  // The dashboard pause toggle gates automatic cycles. `--once` is an explicit
  // operator command, so it bypasses the gate.
  if (!runOnce && (await isPaused())) {
    console.log("[worker] paused — skipping scheduled cycle");
    return;
  }
  const startedAt = new Date();
  console.log(`[worker] cycle start ${startedAt.toISOString()}`);
  try {
    const seeded = await seedPolledAgentsIfEmpty();
    if (seeded) console.log(`[worker] ${seeded} polled agents known`);
    const res = await runCycle();
    console.log(
      `[worker] cycle done — ${res.agents} agents, ${res.totalFound} found, ${res.totalNew} new`,
    );
  } catch (err) {
    console.error("[worker] cycle error:", err);
  }
}

async function main() {
  if (runOnce) {
    await cycle();
    await prisma.$disconnect();
    return;
  }

  const setting = await prisma.appSetting.findUnique({ where: { id: 1 } });
  const schedule = setting?.pollCron ?? env.POLL_CRON;
  if (!cron.validate(schedule)) {
    throw new Error(`Invalid POLL_CRON: ${schedule}`);
  }

  console.log(`[worker] scheduling cycles on "${schedule}"`);
  cron.schedule(schedule, cycle);

  // HTTP trigger surface for the dashboard "Run now" button.
  startTriggerServer(Number(process.env.WORKER_PORT ?? "8787"));

  // Kick one cycle immediately on boot.
  await cycle();
}

main().catch((err) => {
  console.error("[worker] fatal:", err);
  process.exit(1);
});
