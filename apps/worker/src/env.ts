import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Load .env from the repo root regardless of cwd (pnpm runs scripts in the
// package dir). Walk up from this file until we find a .env.
const here = dirname(fileURLToPath(import.meta.url));
for (const candidate of [
  resolve(here, "../../../.env"), // repo root from apps/worker/src
  resolve(here, "../../.env"),
  resolve(process.cwd(), ".env"),
]) {
  if (existsSync(candidate)) {
    config({ path: candidate });
    break;
  }
}

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const env = {
  get DATABASE_URL() {
    return required("DATABASE_URL");
  },
  get ANTHROPIC_API_KEY() {
    return required("ANTHROPIC_API_KEY");
  },
  get SEQUENTUM_API_KEY() {
    return required("SEQUENTUM_API_KEY");
  },
  SEQUENTUM_API_URL:
    process.env.SEQUENTUM_API_URL ?? "https://dashboard.sequentum.com",
  POLL_CRON: process.env.POLL_CRON ?? "*/20 * * * *",
  CONFIDENCE_THRESHOLD: Number(process.env.CONFIDENCE_THRESHOLD ?? "0.6"),
  ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8",
};
