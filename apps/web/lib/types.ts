// Plain shapes returned by the API routes (Prisma Dates serialized to strings).
export interface DiscoveryDTO {
  id: string;
  companyName: string;
  productName: string | null;
  description: string;
  category: string;
  source: string;
  sourceUrl: string;
  launchedAt: string | null;
  discoveredAt: string;
  tags: string[];
  confidence: number;
  status: "NEW" | "REVIEWED" | "ARCHIVED";
}

export interface RunDTO {
  id: string;
  sequentumAgentName: string | null;
  sequentumAgentId: string;
  startedAt: string;
  finishedAt: string | null;
  status: "RUNNING" | "SUCCESS" | "ERROR";
  itemsFound: number;
  newItems: number;
  error: string | null;
  summary: string | null;
}

export interface PolledAgentDTO {
  id: string;
  sequentumAgentId: string;
  name: string;
  sourceLabel: string;
  enabled: boolean;
  lastPolledAt: string | null;
}
