import { describe, expect, it } from "vitest";
import {
  featureForScreen,
  navigationScreenFor,
  screenFromHash,
  SCREENS
} from "../../src/router/routes";

describe("route compatibility", () => {
  it("keeps every current hash screen", () => {
    expect([...SCREENS]).toEqual([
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
    ]);
  });

  it("resolves known hashes and falls back to day", () => {
    expect(screenFromHash("#activities")).toBe("activities");
    expect(screenFromHash("#goals")).toBe("goals");
    expect(screenFromHash("#not-a-screen")).toBe("day");
    expect(screenFromHash("")).toBe("day");
  });

  it("maps screens to product features without changing routes", () => {
    expect(featureForScreen("day")).toBe("journey");
    expect(featureForScreen("week")).toBe("journey");
    expect(featureForScreen("activities")).toBe("activities");
    expect(featureForScreen("paths")).toBe("goals");
    expect(featureForScreen("goals")).toBe("goals");
    expect(featureForScreen("notes")).toBe("journal");
    expect(featureForScreen("organizer")).toBe("organizer");
    expect(featureForScreen("settings")).toBe("settings");
    expect(featureForScreen("document")).toBe("legacy");
  });

  it("maps active navigation without renaming destinations", () => {
    expect(navigationScreenFor("year")).toBe("day");
    expect(navigationScreenFor("goals")).toBe("goals");
    expect(navigationScreenFor("settings")).toBeNull();
    expect(navigationScreenFor("preview")).toBe("sharing");
  });
});
