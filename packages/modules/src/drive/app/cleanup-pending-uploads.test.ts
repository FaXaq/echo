import { describe, expect, it } from "vitest";
import { makeFakeDb, makeFakeFileRecord, makeFakeS3Storage } from "./test-fixtures.js";
import { cleanupPendingUploads } from "./cleanup-pending-uploads.js";

const video = makeFakeFileRecord({
  id: "video-1",
  organizationId: "org-1",
  kind: "video",
  mimeType: "video/quicktime",
  s3Key: "o/a/clip.mov",
  status: "pending",
});

describe("cleanupPendingUploads", () => {
  it("deletes the original and its thumbnail, then the row", async () => {
    const s3Storage = makeFakeS3Storage();
    const deletedKeys: string[] = [];
    s3Storage.deleteObject = async (key) => {
      deletedKeys.push(key);
    };
    const deletedRows: { organizationId: string; id: string }[] = [];
    const createdBefore = new Date("2026-12-01T00:00:00Z");
    let queriedWith: Date | undefined;

    const result = await cleanupPendingUploads(
      {
        db: makeFakeDb(),
        s3Storage,
        findStalePendingFilesQuery: async (_db, input) => {
          queriedWith = input.createdBefore;
          return [video];
        },
        deleteFileByIdCommand: async (_db, scope, { id }) => {
          deletedRows.push({ organizationId: scope.organizationId, id });
          return true;
        },
      },
      { createdBefore },
    );

    expect(queriedWith).toBe(createdBefore);
    expect(deletedKeys).toEqual(["o/a/clip.mov", "o/a/clip.mov.thumbnail.jpg"]);
    expect(deletedRows).toEqual([{ organizationId: "org-1", id: "video-1" }]);
    expect(result).toEqual({ processed: 1, deleted: 1, skipped: 0 });
  });

  it("keeps the row when S3 deletion fails so the next run retries", async () => {
    const s3Storage = makeFakeS3Storage();
    s3Storage.deleteObject = async () => {
      throw new Error("S3 down");
    };
    const deletedRows: string[] = [];
    const skipped: string[] = [];
    const progress: [number, number][] = [];

    const result = await cleanupPendingUploads(
      {
        db: makeFakeDb(),
        s3Storage,
        findStalePendingFilesQuery: async () => [video],
        deleteFileByIdCommand: async (_db, _scope, { id }) => {
          deletedRows.push(id);
          return true;
        },
        onSkip: (file) => skipped.push(file.id),
        onProgress: (done, total) => progress.push([done, total]),
      },
      { createdBefore: new Date() },
    );

    expect(deletedRows).toEqual([]);
    expect(skipped).toEqual(["video-1"]);
    expect(progress).toEqual([
      [0, 1],
      [1, 1],
    ]);
    expect(result).toEqual({ processed: 1, deleted: 0, skipped: 1 });
  });
});
