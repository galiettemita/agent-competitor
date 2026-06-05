import { z } from "zod";
import { DISCOVERY_CATEGORIES } from "@repo/shared/icp";

// Schema for a single discovery the classifier extracts from scraped data.
export const discoverySchema = z.object({
  companyName: z.string().min(1).describe("The company or maker name."),
  productName: z
    .string()
    .nullish()
    .describe("The product/app name, if distinct from the company."),
  description: z
    .string()
    .min(1)
    .describe(
      "1-2 sentences on what the personal AI assistant does and why it matches the ICP.",
    ),
  category: z
    .enum(DISCOVERY_CATEGORIES)
    .describe("Best-fit ICP category for this discovery."),
  sourceUrl: z.string().describe("URL of the launch post / article / profile."),
  launchedAt: z
    .string()
    .nullish()
    .describe("ISO date the product launched, if known."),
  tags: z
    .array(z.string())
    .default([])
    .describe("Short tags, e.g. ['imessage','flights','calendar']."),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("0..1 confidence this genuinely matches the ICP."),
});

export type ClassifiedDiscovery = z.infer<typeof discoverySchema>;

// Schema for the submit_discoveries tool the agent calls at the end.
export const submitSchema = {
  discoveries: z
    .array(discoverySchema)
    .describe("All qualifying discoveries found in this run (may be empty)."),
  summary: z
    .string()
    .describe("One-line summary of what the scrape contained and found."),
};
