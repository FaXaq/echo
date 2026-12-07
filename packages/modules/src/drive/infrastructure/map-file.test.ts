import { describe, expect, it } from "vitest";
import type { FileRow, SongFileRow } from "./map-file.js";
import { toFileRecord, toSongFileRecord } from "./map-file.js";

function makeRow(overrides: Partial<FileRow> = {}): FileRow {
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
    folder_id: null,
    home_event_id: null,
    home_song_id: null,
    ...overrides,
  };
}

function makeSongFileRow(overrides: Partial<SongFileRow> = {}): SongFileRow {
  return {
    ...makeRow(),
    role: null,
    version: null,
    linked_at: new Date("2026-01-02"),
    linked_by: "user-1",
    ...overrides,
  };
}

describe("toFileRecord", () => {
  it("derives the file's home from whichever home column is set", () => {
    expect(toFileRecord(makeRow()).home).toEqual({ kind: "root" });
    expect(toFileRecord(makeRow({ folder_id: "f-1" })).home).toEqual({ kind: "folder", id: "f-1" });
    expect(toFileRecord(makeRow({ home_event_id: "e-1" })).home).toEqual({
      kind: "event",
      id: "e-1",
    });
    expect(toFileRecord(makeRow({ home_song_id: "s-1" })).home).toEqual({
      kind: "song",
      id: "s-1",
    });
  });

  it("throws when the stored kind is unknown", () => {
    expect(() => toFileRecord(makeRow({ kind: "not-a-kind" }))).toThrow();
  });

  it("throws when the stored status is unknown", () => {
    expect(() => toFileRecord(makeRow({ status: "not-a-status" }))).toThrow();
  });

  it("maps duration_seconds through", () => {
    expect(toFileRecord(makeRow({ duration_seconds: 183 })).durationSeconds).toBe(183);
  });

  it("maps a null duration_seconds through", () => {
    expect(toFileRecord(makeRow({ duration_seconds: null })).durationSeconds).toBeNull();
  });

  it("maps has_thumbnail through", () => {
    expect(toFileRecord(makeRow({ has_thumbnail: true })).hasThumbnail).toBe(true);
  });
});

describe("toSongFileRecord", () => {
  it("maps a null role through", () => {
    expect(toSongFileRecord(makeSongFileRow({ role: null })).role).toBeNull();
  });

  it("maps a set role and version through", () => {
    const record = toSongFileRecord(makeSongFileRow({ role: "demo", version: 2 }));
    expect(record.role).toBe("demo");
    expect(record.version).toBe(2);
  });

  it("throws when the stored role is unknown", () => {
    expect(() => toSongFileRecord(makeSongFileRow({ role: "not-a-role" }))).toThrow();
  });
});
