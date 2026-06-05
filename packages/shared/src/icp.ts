/**
 * The Ideal-Customer-Profile (ICP) definition for the Launch Radar.
 *
 * This is the single source of truth for "what counts as a discovery".
 * The worker injects ICP_CRITERIA into the classifier system prompt, and
 * the categories below map to the Prisma `DiscoveryCategory` enum.
 *
 * Keep this in sync with the project memory `launch-radar-target-definition`.
 */

export const ICP_CRITERIA = `
You are hunting for NEWLY EMERGING companies building AUTONOMOUS, PROACTIVE
PERSONAL AI ASSISTANTS for everyday life. A company/product QUALIFIES if it is
building an agent that does one or more of the following:

1. Acts as an autonomous personal AI assistant for everyday personal life
   (NOT a generic chatbot, NOT an enterprise/RPA tool, NOT a coding agent).
2. Is PROACTIVE and reachable through the messaging channels people already use —
   iMessage, WhatsApp, SMS, Telegram, etc. (you can just text it).
3. TAKES REAL-WORLD ACTIONS on the user's behalf — books flights, orders Uber Eats
   / food delivery, places the user's usual coffee order, makes reservations.
4. Has PERSONAL MEMORY / personalization — remembers favorite orders, memorizes the
   user's schedule, learns preferences over time.
5. INTEGRATES WITH PERSONAL DATA — the user's email/Gmail, phone contacts,
   Google Calendar, etc.

EXCLUDE: pure LLM chatbots with no actions, enterprise-only automation/RPA,
developer/coding agents, image/video generators, and anything lacking the
personal-life-assistant + action-taking angle.

Favor companies that appear to be NEWLY launching or recently emerged.
`.trim();

/** Maps to Prisma enum DiscoveryCategory. */
export const DISCOVERY_CATEGORIES = [
  "MESSAGING_ASSISTANT", // talk to it via iMessage/WhatsApp/SMS/Telegram
  "ACTION_AGENT", // books flights, orders food, reservations
  "MEMORY_PERSONALIZATION", // remembers prefs/schedule/favorite orders
  "PERSONAL_DATA_INTEGRATED", // email/contacts/calendar access
  "GENERAL_PERSONAL_ASSISTANT", // broad autonomous personal assistant
  "OTHER",
] as const;

export type DiscoveryCategoryName = (typeof DISCOVERY_CATEGORIES)[number];

export const KNOWN_SOURCES = [
  "producthunt",
  "hackernews",
  "techcrunch",
  "x",
  "linkedin",
  "instagram",
  "other",
] as const;

export type SourceName = (typeof KNOWN_SOURCES)[number];
