export const CATEGORY_LABELS: Record<string, string> = {
  MESSAGING_ASSISTANT: "Messaging assistant",
  ACTION_AGENT: "Takes actions",
  MEMORY_PERSONALIZATION: "Memory / personalization",
  PERSONAL_DATA_INTEGRATED: "Personal-data integrated",
  GENERAL_PERSONAL_ASSISTANT: "Personal assistant",
  OTHER: "Other",
};

export const SOURCE_LABELS: Record<string, string> = {
  techcrunch: "TechCrunch",
  web: "Web (News)",
  bing: "Bing News",
  producthunt: "Product Hunt",
  hackernews: "Hacker News",
  x: "X / Twitter",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  other: "Other",
};

export function timeAgo(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const secs = Math.floor((Date.now() - d.getTime()) / 1000);
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return d.toLocaleDateString();
}
