import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@echo/errors";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import type { FindFilesByIdsQueryPort } from "../infrastructure/index.js";
import { resolveFilesZip, streamFilesZip, uniqueZipEntryName } from "./stream-files-zip.js";
import {
  makeFakeDb,
  makeFakeFileRecord,
  makeFakePermissionChecks,
  makeFakeS3Storage,
} from "./test-fixtures.js";

describe("uniqueZipEntryName", () => {
  it("suffixes duplicates before the extension and skips taken suffixes", () => {
    const used = new Set<string>();
    expect(
      ["demo.wav", "demo (1).wav", "demo.wav", "README", "README", ".env", ".env"].map((name) =>
        uniqueZipEntryName(name, used),
      ),
    ).toEqual([
      "demo.wav",
      "demo (1).wav",
      "demo (2).wav",
      "README",
      "README (1)",
      ".env",
      ".env (1)",
    ]);
  });
});

describe("streamFilesZip", () => {
  const files = [
    makeFakeFileRecord({
      id: "a",
      filename: "song.mp3",
      s3Key: "k/a",
      sizeBytes: 5,
      status: "uploaded",
    }),
    makeFakeFileRecord({
      id: "b",
      filename: "song.mp3",
      s3Key: "k/b",
      sizeBytes: 3,
      status: "uploaded",
    }),
    makeFakeFileRecord({ id: "c", filename: "pending.mp3", s3Key: "k/c", status: "pending" }),
  ];
  const findFilesByIdsQuery: FindFilesByIdsQueryPort = async () => files;
  const bodies: Record<string, string> = { "k/a": "hello", "k/b": "abc" };
  const fakeFetch = async (input: string | URL | Request) => {
    const key = new URL(String(input)).pathname.slice(1);
    return new Response(bodies[key]);
  };
  const deps = (allowed = true, storedKeys = Object.keys(bodies)) => ({
    db: makeFakeDb(),
    s3Storage: {
      ...makeFakeS3Storage(),
      headObject: async (key: string) =>
        storedKeys.includes(key)
          ? { exists: true, sizeBytes: bodies[key].length }
          : { exists: false, sizeBytes: null },
    },
    findFilesByIdsQuery,
    fetch: fakeFetch,
    ...makeFakePermissionChecks({
      userHasPermissionInOrganization: async () => ({ success: allowed, error: null, role: null }),
    }),
  });
  const input = { ids: ["a", "b", "c"], scope: createOrganizationScope("org-1") };

  it("streams a zip of uploaded files whose size matches the predicted length", async () => {
    const { stream, length } = await streamFilesZip(deps(), input);
    const zip = new Uint8Array(await new Response(stream).arrayBuffer());
    const text = new TextDecoder().decode(zip);

    expect(BigInt(zip.length)).toBe(length);
    expect(text).toContain("song.mp3");
    expect(text).toContain("song (1).mp3");
    expect(text).not.toContain("pending.mp3");
  });

  it("leaves out files whose object is missing from storage", async () => {
    const { stream, length } = await streamFilesZip(deps(true, ["k/b"]), input);
    const zip = new Uint8Array(await new Response(stream).arrayBuffer());
    const text = new TextDecoder().decode(zip);

    expect(BigInt(zip.length)).toBe(length);
    expect(text).toContain("song.mp3");
    expect(text).not.toContain("song (1).mp3");
  });

  it("reports pending and missing files without exposing storage keys", async () => {
    const files = [
      makeFakeFileRecord({ id: "a", filename: "here.mp3", s3Key: "k/a", status: "uploaded" }),
      makeFakeFileRecord({ id: "b", filename: "gone.mp3", s3Key: "k/b", status: "uploaded" }),
      makeFakeFileRecord({ id: "c", filename: "pending.mp3", s3Key: "k/c", status: "pending" }),
    ];
    const { missingFilenames } = await resolveFilesZip(
      { ...deps(true, ["k/a"]), findFilesByIdsQuery: async () => files },
      input,
    );

    expect(missingFilenames).toEqual(["gone.mp3", "pending.mp3"]);
  });

  it("throws NotFoundError when no selected object is in storage", async () => {
    await expect(streamFilesZip(deps(true, []), input)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("refuses users without drive read permission", async () => {
    await expect(streamFilesZip(deps(false), input)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
