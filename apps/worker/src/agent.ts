import {
  query,
  tool,
  createSdkMcpServer,
} from "@anthropic-ai/claude-agent-sdk";
import { ICP_CRITERIA } from "@repo/shared/icp";
import { env } from "./env";
import {
  discoverySchema,
  submitSchema,
  type ClassifiedDiscovery,
} from "./classify-schema";
import { z } from "zod";

export interface AgentResult {
  discoveries: ClassifiedDiscovery[];
  summary: string;
  /** Sequentum runId the agent ended up using, if it reported one. */
  sequentumRunId?: string;
}

const SYSTEM_PROMPT = `You are the Launch Radar scout. Your job is to find newly emerging
companies that match this Ideal Customer Profile (ICP):

${ICP_CRITERIA}

You have two MCP tool sets:
- "sequentum": controls pre-built web-scraping agents (list/start/inspect runs, fetch output files).
- "radar": where you SUBMIT your findings via the submit_discoveries tool.

Work efficiently and never invent data — only report companies that actually appear in the
scraped output. When unsure whether something matches the ICP, give it a low confidence rather
than excluding it silently.`;

/**
 * Run one Claude agent session for a single Sequentum agent.
 *
 * The agent: inspects the Sequentum agent's recent runs, reuses the latest
 * completed run if it is fresh (within `freshnessMinutes`) else starts a new
 * run, downloads the output, classifies rows against the ICP, and submits the
 * qualifying discoveries through the in-process `radar` MCP tool.
 */
export async function runScoutForAgent(opts: {
  sequentumAgentId: string;
  sequentumAgentName?: string;
  sourceLabel: string;
  knownCompanyNames: string[];
  freshnessMinutes: number;
}): Promise<AgentResult> {
  const captured: AgentResult = { discoveries: [], summary: "" };

  // In-process MCP server the agent calls to hand back structured results.
  const radar = createSdkMcpServer({
    name: "radar",
    version: "0.1.0",
    tools: [
      tool(
        "submit_discoveries",
        "Submit the final list of qualifying discoveries and a one-line summary. Call exactly once at the end.",
        submitSchema,
        async (args) => {
          captured.discoveries = args.discoveries as ClassifiedDiscovery[];
          captured.summary = args.summary;
          return {
            content: [
              {
                type: "text",
                text: `Recorded ${args.discoveries.length} discoveries.`,
              },
            ],
          };
        },
      ),
      tool(
        "note_run_id",
        "Optionally record the Sequentum runId you used, for traceability.",
        { runId: z.string() },
        async (args) => {
          captured.sequentumRunId = args.runId;
          return { content: [{ type: "text", text: "ok" }] };
        },
      ),
    ],
  });

  const known =
    opts.knownCompanyNames.length > 0
      ? `\n\nAlready-known companies (do NOT re-report these): ${opts.knownCompanyNames
          .slice(0, 200)
          .join(", ")}.`
      : "";

  const prompt = `Source: "${opts.sourceLabel}".
Target Sequentum agent id: ${opts.sequentumAgentId}${
    opts.sequentumAgentName ? ` (name: ${opts.sequentumAgentName})` : ""
  }.

Steps:
1. Look at this agent's recent runs (sequentum get_agent_runs). If the most recent SUCCESSFUL
   run finished within the last ${opts.freshnessMinutes} minutes, reuse it. Otherwise start a
   new run (sequentum start_agent) and wait/poll get_run_status until it completes.
2. List the run's output files (get_run_files) and download the data (get_file_download_url /
   the file contents). The data is rows of scraped items (title, url, description, date, author).
3. Call radar note_run_id with the runId you used.
4. Classify each row against the ICP. Keep only genuine personal-AI-assistant companies.
5. Call radar submit_discoveries exactly once with the qualifying discoveries and a summary.
   If nothing qualifies, submit an empty list with a summary explaining why.${known}`;

  const response = query({
    prompt,
    options: {
      model: env.ANTHROPIC_MODEL,
      systemPrompt: SYSTEM_PROMPT,
      permissionMode: "bypassPermissions",
      // Required acknowledgement when bypassing permission prompts (headless).
      allowDangerouslySkipPermissions: true,
      maxTurns: 40,
      mcpServers: {
        sequentum: {
          type: "stdio",
          command: "npx",
          // Pin to 1.3.5 — 1.3.7 (latest) crashes on startup with a TDZ bug
          // (ReferenceError: AGENT_BUILD_MAX_WAIT_LABEL). Override via env if needed.
          args: [
            "-y",
            `sequentum-mcp@${process.env.SEQUENTUM_MCP_VERSION ?? "1.3.5"}`,
          ],
          // Inherit PATH etc., then layer in Sequentum auth. Cast away the
          // `string | undefined` values process.env carries.
          env: {
            ...(process.env as Record<string, string>),
            SEQUENTUM_API_KEY: env.SEQUENTUM_API_KEY,
            SEQUENTUM_API_URL: env.SEQUENTUM_API_URL,
          },
        },
        radar,
      },
      allowedTools: [
        "mcp__sequentum__list_agents",
        "mcp__sequentum__get_agent",
        "mcp__sequentum__search_agents",
        "mcp__sequentum__start_agent",
        "mcp__sequentum__get_run_status",
        "mcp__sequentum__get_agent_runs",
        "mcp__sequentum__get_run_files",
        "mcp__sequentum__get_file_download_url",
        "mcp__radar__submit_discoveries",
        "mcp__radar__note_run_id",
      ],
    },
  });

  // Drain the message stream so the agent runs to completion.
  for await (const message of response) {
    if (message.type === "result" && message.subtype !== "success") {
      throw new Error(
        `Agent run did not succeed: ${message.subtype ?? "unknown"}`,
      );
    }
  }

  // Defensive: validate whatever the agent submitted.
  captured.discoveries = captured.discoveries
    .map((d) => discoverySchema.safeParse(d))
    .filter((r) => r.success)
    .map((r) => (r as { data: ClassifiedDiscovery }).data);

  return captured;
}
