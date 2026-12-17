import { describe, expect, it } from "vitest";
import { toCalendarEvent, type CalendarEventRow } from "./map-calendar-event.js";

function makeRow(overrides: Partial<CalendarEventRow> = {}): CalendarEventRow {
  return {
    id: "1",
    folder_id: "folder-1",
    title: "Standup",
    description: null,
    start_date: new Date("2026-08-05T09:00:00Z"),
    end_date: new Date("2026-08-05T09:30:00Z"),
    all_day: false,
    color: "blue",
    type: null,
    created_at: new Date("2026-08-05T08:00:00Z"),
    updated_at: null,
    organization_id: "org-1",
    organization_name: "Acme Inc",
    organization_slug: "acme-inc",
    created_by: "user-1",
    created_by_name: "Jane Doe",
    updated_by: null,
    place_name: null,
    place_address: null,
    place_lat: null,
    place_lng: null,
    ...overrides,
  };
}

describe("toCalendarEvent", () => {
  it("maps a null type to null", () => {
    expect(toCalendarEvent(makeRow({ type: null })).type).toBeNull();
  });

  it("parses a valid stored type", () => {
    expect(toCalendarEvent(makeRow({ type: "concert" })).type).toBe("concert");
  });

  it("throws when the stored type is not a known EventType", () => {
    expect(() => toCalendarEvent(makeRow({ type: "not-a-type" }))).toThrow();
  });
});
