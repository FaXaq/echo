import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@echo/errors";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import type { FindFilesByIdsQueryPort } from "../infrastructure/index.js";
import { streamFilesZip, uniqueZipEntryName } from "./stream-files-zip.js";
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
  const deps = (allowed = true) => ({
    db: makeFakeDb(),
    s3Storage: makeFakeS3Storage(),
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

  it("refuses users without drive read permission", async () => {
    await expect(streamFilesZip(deps(false), input)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
