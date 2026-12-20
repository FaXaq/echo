import { describe, expect, it } from "vitest";
import { toSongFileRecord, type SongFileRow } from "./map-song-file.js";

function makeRow(overrides: Partial<SongFileRow> = {}): SongFileRow {
  return {
    id: "file-1",
    organization_id: "org-1",
    uploaded_by: "user-1",
    uploaded_by_name: "Test User",
    kind: "audio",
    mime_type: "audio/mpeg",
    size_bytes: "100",
    duration_seconds: null,
    width: null,
    height: null,
    has_thumbnail: false,
    filename: "demo.mp3",
    original_filename: "demo.mp3",
    s3_key: "org/org-1/file-1/demo.mp3",
    status: "uploaded",
    created_at: new Date("2026-01-01"),
    updated_at: null,
    role: "demo",
    version: 2,
    linked_at: new Date("2026-01-02"),
    linked_by: "user-1",
    ...overrides,
  };
}

describe("toSongFileRecord", () => {
  it("maps the role and version through", () => {
    expect(toSongFileRecord(makeRow())).toMatchObject({ id: "file-1", role: "demo", version: 2 });
  });

  it("throws when the stored role is unknown", () => {
    expect(() => toSongFileRecord(makeRow({ role: "not-a-role" }))).toThrow();
  });
});
