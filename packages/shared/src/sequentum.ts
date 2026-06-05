/**
 * Thin Sequentum Cloud REST helper.
 *
 * The PRIMARY path for driving Sequentum is the Claude agent + Sequentum MCP
 * (see apps/worker). This REST client is a lightweight fallback for things that
 * are simpler done directly: connectivity checks, listing agents to seed the
 * DB, and downloading a run's output files.
 *
 * Auth: header `Authorization: ApiKey <SEQUENTUM_API_KEY>`.
 * Base URL: https://dashboard.sequentum.com (override via SEQUENTUM_API_URL).
 */

const BASE_URL = (
  process.env.SEQUENTUM_API_URL ?? "https://dashboard.sequentum.com"
).replace(/\/$/, "");

export interface SequentumAgent {
  id: string;
  name: string;
  [key: string]: unknown;
}

export interface SequentumRun {
  id: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  [key: string]: unknown;
}

export interface SequentumRunFile {
  id: string;
  name?: string;
  [key: string]: unknown;
}

export class SequentumError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: string,
  ) {
    super(message);
    this.name = "SequentumError";
  }
}

function apiKey(): string {
  const key = process.env.SEQUENTUM_API_KEY;
  if (!key) {
    throw new Error(
      "SEQUENTUM_API_KEY is not set. Add it to your .env (format sk-...).",
    );
  }
  return key;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `ApiKey ${apiKey()}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new SequentumError(
      `Sequentum ${init?.method ?? "GET"} ${path} -> ${res.status}`,
      res.status,
      text,
    );
  }
  return (text ? JSON.parse(text) : {}) as T;
}

/** GET /api/v1/agent/all */
export async function listAgents(): Promise<SequentumAgent[]> {
  const data = await request<SequentumAgent[] | { agents?: SequentumAgent[] }>(
    "/api/v1/agent/all",
  );
  const list = Array.isArray(data) ? data : (data.agents ?? []);
  // Sequentum returns numeric ids; normalize to string everywhere downstream.
  return list.map((a) => ({ ...a, id: String(a.id) }));
}

/** GET /api/v1/agent/{agentId} */
export function getAgent(agentId: string): Promise<SequentumAgent> {
  return request<SequentumAgent>(`/api/v1/agent/${agentId}`);
}

/** POST /api/v1/agent/{agentId}/start */
export function startAgent(
  agentId: string,
  body: Record<string, unknown> = {},
): Promise<{ runId?: string } & Record<string, unknown>> {
  return request(`/api/v1/agent/${agentId}/start`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** GET /api/v1/agent/{agentId}/runs (newest first) */
export function getAgentRuns(agentId: string): Promise<SequentumRun[]> {
  return request<SequentumRun[]>(`/api/v1/agent/${agentId}/runs`);
}

/** GET /api/v1/agent/{agentId}/run/{runId}/files */
export function getRunFiles(
  agentId: string,
  runId: string,
): Promise<SequentumRunFile[]> {
  return request<SequentumRunFile[]>(
    `/api/v1/agent/${agentId}/run/${runId}/files`,
  );
}

/** Download a single run file's raw text (CSV/JSON). */
export async function downloadRunFile(
  agentId: string,
  runId: string,
  fileId: string,
): Promise<string> {
  const res = await fetch(
    `${BASE_URL}/api/v1/agent/${agentId}/run/${runId}/file/${fileId}/download`,
    { headers: { Authorization: `ApiKey ${apiKey()}` } },
  );
  if (!res.ok) {
    throw new SequentumError(
      `Sequentum download ${fileId} -> ${res.status}`,
      res.status,
      await res.text(),
    );
  }
  return res.text();
}
