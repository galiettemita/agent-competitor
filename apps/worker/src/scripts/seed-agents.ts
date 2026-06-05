import "../env";
import { prisma } from "@repo/shared";
import { syncPolledAgents } from "../orchestrate";

// Sync the PolledAgent table from Sequentum (new agents arrive disabled).
// Run: pnpm --filter @repo/worker seed-agents
async function main() {
  const n = await syncPolledAgents();
  console.log(`PolledAgent table now knows ${n} agent(s). Enable them in /settings.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
