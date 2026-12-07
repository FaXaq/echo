import { describe, expect, it, vi } from "vitest";
import { makeDbAdapter } from "@echo/db";
import { NotFoundError } from "@echo/errors";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import { deleteSong } from "./delete-song.js";
import type { DeleteSongCommandPort } from "../infrastructure/delete-song.command.port.js";

const scope = createOrganizationScope("org-1");

const { db } = makeDbAdapter({
  host: "localhost",
  port: 5432,
  user: "test",
  password: "test",
  name: "test",
});

function makeFakeS3Storage(overrides: Partial<S3StoragePort> = {}): S3StoragePort {
  return {
    createUploadUrl: async () => ({ url: "" }),
    createMultipartUpload: async () => ({ uploadId: "", partUrls: [] }),
    completeMultipartUpload: async () => {},
    abortMultipartUpload: async () => {},
    createDownloadUrl: async () => ({ url: "" }),
    headObject: async () => ({ exists: true, sizeBytes: 1 }),
    deleteObject: async () => {},
    ...overrides,
  };
}

describe("deleteSong", () => {
  it("passes deleteFiles through and deletes the storage objects of the files it deleted", async () => {
    const deletedKeys: string[] = [];
    const deleteSongCommand = vi.fn<DeleteSongCommandPort>(async () => ({
      deletedFiles: [{ id: "file-1", s3Key: "org/org-1/file-1/a.mp3", mimeType: "audio/mpeg" }],
    }));

    const failures = await deleteSong(
      {
        db,
        deleteSongCommand,
        s3Storage: makeFakeS3Storage({
          deleteObject: async (key) => {
            deletedKeys.push(key);
          },
        }),
      },
      { id: "song-1", deleteFiles: true, scope },
    );

    expect(deleteSongCommand).toHaveBeenCalledWith(db, scope, { id: "song-1", deleteFiles: true });
    expect(deletedKeys).toEqual(["org/org-1/file-1/a.mp3"]);
    expect(failures).toEqual([]);
  });

  it("throws NotFoundError when the song doesn't exist", async () => {
    await expect(
      deleteSong(
        {
          db,
          deleteSongCommand: async () => null,
          s3Storage: makeFakeS3Storage(),
        },
        { id: "missing", deleteFiles: false, scope },
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("reports S3 delete failures per file", async () => {
    const error = new Error("s3 down");

    const failures = await deleteSong(
      {
        db,
        deleteSongCommand: async () => ({
          deletedFiles: [
            { id: "file-ok", s3Key: "org/org-1/file-ok/a.mp3", mimeType: "audio/mpeg" },
            { id: "file-failing", s3Key: "org/org-1/file-failing/b.mp3", mimeType: "audio/mpeg" },
          ],
        }),
        s3Storage: makeFakeS3Storage({
          deleteObject: async (key) => {
            if (key.includes("file-failing")) throw error;
          },
        }),
      },
      { id: "song-1", deleteFiles: false, scope },
    );

    expect(failures).toEqual([{ fileId: "file-failing", error }]);
  });
});
