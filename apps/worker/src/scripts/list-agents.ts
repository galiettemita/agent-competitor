import "../env";
import { listAgents } from "@repo/shared";

// Connectivity check: confirms SEQUENTUM_API_KEY works against the Cloud REST
// API and prints the agents available to drive. Run: pnpm list-agents
async function main() {
  const agents = await listAgents();
  if (agents.length === 0) {
    console.log(
      "No agents found. Build your scraping agents in Sequentum Cloud (Phase 0).",
    );
    return;
  }
  console.log(`Found ${agents.length} Sequentum agent(s):\n`);
  for (const a of agents) {
    console.log(`  • ${a.name ?? "(unnamed)"}  [id: ${a.id}]`);
  }
}

main().catch((err) => {
  console.error("Failed to list agents:", err);
  process.exit(1);
});
