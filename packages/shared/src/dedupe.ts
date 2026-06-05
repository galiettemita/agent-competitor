/**
 * Deterministic dedupe key for a discovery.
 *
 * Two scrapes of the same launch (even across cycles, even from slightly
 * different URLs on the same host) collapse to one row. We normalize the
 * company name and fall back to the URL host so re-runs upsert instead of
 * inserting duplicates.
 */
export function dedupeKey(input: {
  companyName: string;
  sourceUrl?: string | null;
}): string {
  const name = normalizeName(input.companyName);
  const host = hostnameOf(input.sourceUrl);
  return `${name}|${host}`;
}

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents (combining marks)
    .replace(/\b(inc|llc|ltd|corp|co|ai|app|labs|the)\b/g, "") // common noise
    .replace(/[^a-z0-9]+/g, "") // keep alphanumerics only
    .trim();
}

export function hostnameOf(url?: string | null): string {
  if (!url) return "";
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
