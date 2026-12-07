import { describe, expect, it } from "vitest";
import { deleteFileObjects } from "./delete-file-objects.js";
import { makeFakeS3Storage } from "./test-fixtures.js";

describe("deleteFileObjects", () => {
  it("deletes every storage object of each file, including previews and thumbnails", async () => {
    const deletedKeys: string[] = [];
    const s3Storage = {
      ...makeFakeS3Storage(),
      deleteObject: async (key: string) => {
        deletedKeys.push(key);
      },
    };

    const failures = await deleteFileObjects({ s3Storage }, [
      { id: "file-1", s3Key: "a.mp3", mimeType: "audio/mpeg" },
      { id: "file-2", s3Key: "b.png", mimeType: "image/png" },
    ]);

    expect(failures).toEqual([]);
    expect(deletedKeys.sort()).toEqual(["a.mp3", "b.png", "b.png.thumbnail.jpg"]);
  });

  it("reports the files whose objects could not be deleted", async () => {
    const error = new Error("S3 down");
    const s3Storage = {
      ...makeFakeS3Storage(),
      deleteObject: async (key: string) => {
        if (key === "b.mp3") throw error;
      },
    };

    const failures = await deleteFileObjects({ s3Storage }, [
      { id: "file-1", s3Key: "a.mp3", mimeType: "audio/mpeg" },
      { id: "file-2", s3Key: "b.mp3", mimeType: "audio/mpeg" },
    ]);

    expect(failures).toEqual([{ fileId: "file-2", error }]);
  });
});
