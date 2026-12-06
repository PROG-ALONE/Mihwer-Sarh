export const SCREENS = [
  "day",
  "week",
  "month",
  "year",
  "activities",
  "paths",
  "goals",
  "notes",
  "organizer",
  "settings",
  "document",
  "sharing",
  "preview"
] as const;

export type Screen = (typeof SCREENS)[number];

export type Feature =
  | "journey"
  | "activities"
  | "goals"
  | "journal"
  | "organizer"
  | "settings"
  | "legacy";

export const ROUTE_SET: ReadonlySet<string> = new Set(SCREENS);

export function isScreen(value: string): value is Screen {
  return ROUTE_SET.has(value);
}

export function screenFromHash(hash: string, fallback: Screen = "day"): Screen {
  const raw = hash.replace(/^#/, "").trim();
  return isScreen(raw) ? raw : fallback;
}

export function featureForScreen(screen: Screen): Feature {
  if (screen === "day" || screen === "week" || screen === "month" || screen === "year") return "journey";
  if (screen === "activities") return "activities";
  if (screen === "paths" || screen === "goals") return "goals";
  if (screen === "notes") return "journal";
  if (screen === "organizer") return "organizer";
  if (screen === "settings") return "settings";
  return "legacy";
}

export function navigationScreenFor(screen: Screen): Screen | null {
  if (screen === "day" || screen === "week" || screen === "month" || screen === "year" || screen === "document") {
    return "day";
  }
  if (screen === "preview") return "sharing";
  if (screen === "settings") return null;
  return screen;
}
