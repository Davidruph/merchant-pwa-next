// Bump this and the SQL acceptance version when the published terms change.
export const LEGAL_VERSION = "2026-09-18";
export const ANALYTICS_CONSENT_KEY = "kanti-analytics-consent-v1";
export const ANALYTICS_CONSENT_MAX_AGE = 180 * 24 * 60 * 60 * 1000;
export type AnalyticsChoice = { version: 1; allowed: boolean; savedAt: number };
export function parseAnalyticsChoice(
  raw: string | null,
  now = Date.now()
): AnalyticsChoice | null {
  try {
    const value = JSON.parse(raw ?? "null");
    return value?.version === 1 &&
      typeof value.allowed === "boolean" &&
      typeof value.savedAt === "number" &&
      value.savedAt <= now &&
      now - value.savedAt < ANALYTICS_CONSENT_MAX_AGE
      ? value
      : null;
  } catch {
    return null;
  }
}
export function publicAnalyticsUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (!["/", "/terms", "/privacy"].includes(url.pathname)) return null;
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
