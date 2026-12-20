import { describe, expect, it } from "vitest";
import { eventFolderName } from "./index.js";

describe("eventFolderName", () => {
  // An all-day event on July 22nd in Paris starts on July 21st in UTC.
  const startDate = new Date("2026-07-21T22:00:00Z");

  it("uses the day of the given timezone", () => {
    expect(eventFolderName({ title: "Gig", startDate, timeZone: "Europe/Paris" })).toBe(
      "2026-07-22 · Gig",
    );
    expect(eventFolderName({ title: "Gig", startDate, timeZone: "UTC" })).toBe("2026-07-21 · Gig");
  });

  it("falls back to Untitled", () => {
    expect(eventFolderName({ title: " ", startDate, timeZone: "UTC" })).toBe(
      "2026-07-21 · Untitled",
    );
  });
});
