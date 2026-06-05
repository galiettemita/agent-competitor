import {
  prisma,
  dedupeKey,
  listAgents,
  DiscoveryCategory,
  RunStatus,
  type PolledAgent,
} from "@repo/shared";
import { env } from "./env";
import { runScoutForAgent } from "./agent";
import type { ClassifiedDiscovery } from "./classify-schema";

/**
 * How fresh a prior Sequentum run must be to reuse instead of re-scraping.
 * We reuse generously (default 12h) because scrapes can be slow/expensive —
 * better to classify a recent completed run than block on a new one. For
 * step-minute crons (every N minutes) we reuse within one interval; else 12h.
 */
function freshnessMinutes(cron: string): number {
  const m = cron.match(/^\*\/(\d+)/);
  return m ? Number(m[1]) : 720;
}

/**
 * Whether the operator has paused the worker from the dashboard. When true,
 * scheduled cycles and manual triggers both no-op. Reads the single AppSetting
 * row fresh each call so the toggle takes effect without restarting the worker.
 */
export async function isPaused(): Promise<boolean> {
  const setting = await prisma.appSetting.findUnique({ where: { id: 1 } });
  return setting?.paused ?? false;
}

/**
 * If no PolledAgents exist yet, seed the table from Sequentum so /settings has
 * something to toggle. Source label is guessed from the agent name; the user
 * can correct it in the UI later.
 */
export async function seedPolledAgentsIfEmpty(): Promise<number> {
  const count = await prisma.polledAgent.count();
  if (count > 0) return count;

  const agents = await listAgents();
  for (const a of agents) {
    await prisma.polledAgent.upsert({
      where: { sequentumAgentId: a.id },
      update: {},
      create: {
        sequentumAgentId: a.id,
        name: a.name ?? a.id,
        sourceLabel: guessSource(a.name ?? ""),
        enabled: false, // off by default — user opts in from /settings
      },
    });
  }
  return agents.length;
}

/**
 * Upsert ALL Sequentum agents into PolledAgent (unlike the seed-if-empty
 * helper). New agents arrive disabled; existing rows keep their enabled state
 * and source label. Returns the full current list.
 */
export async function syncPolledAgents(): Promise<number> {
  const agents = await listAgents();
  for (const a of agents) {
    await prisma.polledAgent.upsert({
      where: { sequentumAgentId: a.id },
      update: { name: a.name ?? a.id },
      create: {
        sequentumAgentId: a.id,
        name: a.name ?? a.id,
        sourceLabel: guessSource(a.name ?? ""),
        enabled: false,
      },
    });
  }
  return agents.length;
}

function guessSource(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("product")) return "producthunt";
  if (n.includes("hacker") || n.includes("hn")) return "hackernews";
  if (n.includes("techcrunch") || n.includes("venturebeat")) return "techcrunch";
  if (n.includes("twitter") || n.includes(" x ") || n.endsWith(" x")) return "x";
  if (n.includes("linkedin")) return "linkedin";
  if (n.includes("instagram") || n.includes("insta")) return "instagram";
  return "other";
}

function toCategory(value: string): DiscoveryCategory {
  return (Object.values(DiscoveryCategory) as string[]).includes(value)
    ? (value as DiscoveryCategory)
    : DiscoveryCategory.OTHER;
}

/** Run one full polling cycle across all enabled agents. */
export async function runCycle(): Promise<{
  agents: number;
  totalFound: number;
  totalNew: number;
}> {
  const setting = await prisma.appSetting.findUnique({ where: { id: 1 } });
  const threshold = setting?.confidenceThreshold ?? env.CONFIDENCE_THRESHOLD;
  const cron = setting?.pollCron ?? env.POLL_CRON;
  const fresh = freshnessMinutes(cron);

  const enabled = await prisma.polledAgent.findMany({ where: { enabled: true } });
  if (enabled.length === 0) {
    console.warn(
      "[orchestrate] No enabled PolledAgents. Seed + enable agents in /settings first.",
    );
    return { agents: 0, totalFound: 0, totalNew: 0 };
  }

  // Recent known names so the agent doesn't re-report existing discoveries.
  const recent = await prisma.discovery.findMany({
    orderBy: { discoveredAt: "desc" },
    take: 200,
    select: { companyName: true },
  });
  const knownCompanyNames = recent.map((r) => r.companyName);

  let totalFound = 0;
  let totalNew = 0;

  // One agent at a time keeps Sequentum + Anthropic load predictable.
  for (const agent of enabled) {
    const { found, created } = await pollAgent(agent, {
      threshold,
      fresh,
      knownCompanyNames,
    });
    totalFound += found;
    totalNew += created;
  }

  return { agents: enabled.length, totalFound, totalNew };
}

async function pollAgent(
  agent: PolledAgent,
  ctx: { threshold: number; fresh: number; knownCompanyNames: string[] },
): Promise<{ found: number; created: number }> {
  const run = await prisma.scrapeRun.create({
    data: {
      sequentumAgentId: agent.sequentumAgentId,
      sequentumAgentName: agent.name,
      status: RunStatus.RUNNING,
    },
  });

  try {
    const result = await runScoutForAgent({
      sequentumAgentId: agent.sequentumAgentId,
      sequentumAgentName: agent.name,
      sourceLabel: agent.sourceLabel,
      knownCompanyNames: ctx.knownCompanyNames,
      freshnessMinutes: ctx.fresh,
    });

    const qualifying = result.discoveries.filter(
      (d) => d.confidence >= ctx.threshold,
    );

    let created = 0;
    for (const d of qualifying) {
      const wasNew = await upsertDiscovery(d, agent.sourceLabel, run.id);
      if (wasNew) created++;
    }

    await prisma.scrapeRun.update({
      where: { id: run.id },
      data: {
        status: RunStatus.SUCCESS,
        finishedAt: new Date(),
        sequentumRunId: result.sequentumRunId,
        itemsFound: result.discoveries.length,
        newItems: created,
        summary: result.summary?.slice(0, 1000),
      },
    });

    await prisma.polledAgent.update({
      where: { id: agent.id },
      data: { lastPolledAt: new Date() },
    });

    console.log(
      `[orchestrate] ${agent.name}: ${result.discoveries.length} found, ${created} new`,
    );
    return { found: result.discoveries.length, created };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[orchestrate] ${agent.name} failed: ${message}`);
    await prisma.scrapeRun.update({
      where: { id: run.id },
      data: {
        status: RunStatus.ERROR,
        finishedAt: new Date(),
        error: message.slice(0, 2000),
      },
    });
    return { found: 0, created: 0 };
  }
}

/** Upsert by dedupeKey. Returns true if a new row was created. */
async function upsertDiscovery(
  d: ClassifiedDiscovery,
  source: string,
  scrapeRunId: string,
): Promise<boolean> {
  const key = dedupeKey({ companyName: d.companyName, sourceUrl: d.sourceUrl });
  const existing = await prisma.discovery.findUnique({
    where: { dedupeKey: key },
    select: { id: true },
  });

  const data = {
    companyName: d.companyName,
    productName: d.productName ?? null,
    description: d.description,
    category: toCategory(d.category),
    source,
    sourceUrl: d.sourceUrl,
    launchedAt: d.launchedAt ? safeDate(d.launchedAt) : null,
    tags: d.tags ?? [],
    confidence: d.confidence,
    raw: d as unknown as object,
  };

  if (existing) {
    await prisma.discovery.update({
      where: { dedupeKey: key },
      // Refresh confidence/desc but keep the user's status + original discoveredAt.
      data: { confidence: data.confidence, description: data.description, raw: data.raw },
    });
    return false;
  }

  await prisma.discovery.create({
    data: { ...data, dedupeKey: key, scrapeRunId },
  });
  return true;
}

function safeDate(s: string): Date | null {
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t);
}
