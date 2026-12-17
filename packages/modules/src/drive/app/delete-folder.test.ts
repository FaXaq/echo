import { describe, expect, it, vi } from "vitest";
import { ConflictError, ForbiddenError, NotFoundError } from "@echo/errors";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import { deleteFolder } from "./delete-folder.js";
import {
  makeFakeDb,
  makeFakeFindFolderById,
  makeFakeFolderRecord,
  makeFakePermissionChecks,
  makeFakeS3Storage,
} from "./test-fixtures.js";
import type { DeleteFolderCascadeCommandPort } from "../infrastructure/index.js";

const scope = createOrganizationScope("org-1");

describe("deleteFolder", () => {
  it("rejects a member without drive:delete permission", async () => {
    const deleteFolderCascadeCommand: DeleteFolderCascadeCommandPort = async () => ({
      deletedFiles: [],
    });

    await expect(
      deleteFolder(
        {
          db: makeFakeDb(),
          s3Storage: makeFakeS3Storage(),
          findFolderByIdQuery: makeFakeFindFolderById(),
          deleteFolderCascadeCommand,
          ...makeFakePermissionChecks({
            userHasPermissionInOrganization: async () => ({
              success: false,
              error: null,
              role: null,
            }),
          }),
        },
        { id: "folder-1", scope },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("throws NotFoundError when the folder doesn't exist in this organization", async () => {
    const deleteFolderCascadeCommand: DeleteFolderCascadeCommandPort = async () => null;

    await expect(
      deleteFolder(
        {
          db: makeFakeDb(),
          s3Storage: makeFakeS3Storage(),
          findFolderByIdQuery: makeFakeFindFolderById(),
          deleteFolderCascadeCommand,
          ...makeFakePermissionChecks(),
        },
        { id: "missing", scope },
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("refuses to delete a managed folder", async () => {
    const deleteFolderCascadeCommand = vi.fn(async () => ({ deletedFiles: [] }));

    await expect(
      deleteFolder(
        {
          db: makeFakeDb(),
          s3Storage: makeFakeS3Storage(),
          findFolderByIdQuery: makeFakeFindFolderById(makeFakeFolderRecord({ managed: true })),
          deleteFolderCascadeCommand,
          ...makeFakePermissionChecks(),
        },
        { id: "folder-1", scope },
      ),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(deleteFolderCascadeCommand).not.toHaveBeenCalled();
  });

  it("deletes the S3 objects for every hard-deleted file and reports none failed", async () => {
    const s3Storage = makeFakeS3Storage(["org/org-1/file-1/a.mp3", "org/org-1/file-2/b.mp3"]);
    const deleteFolderCascadeCommand: DeleteFolderCascadeCommandPort = async () => ({
      deletedFiles: [
        { id: "file-1", s3Key: "org/org-1/file-1/a.mp3", mimeType: "audio/mpeg" },
        { id: "file-2", s3Key: "org/org-1/file-2/b.mp3", mimeType: "audio/mpeg" },
      ],
    });

    const failures = await deleteFolder(
      {
        db: makeFakeDb(),
        s3Storage,
        findFolderByIdQuery: makeFakeFindFolderById(),
        deleteFolderCascadeCommand,
        ...makeFakePermissionChecks(),
      },
      { id: "folder-1", scope },
    );

    expect(failures).toEqual([]);
  });

  it("reports files whose S3 object failed to delete", async () => {
    const s3Storage = makeFakeS3Storage();
    const failingS3Storage = {
      ...s3Storage,
      deleteObject: async (key: string) => {
        throw new Error(`boom: ${key}`);
      },
    };
    const deleteFolderCascadeCommand: DeleteFolderCascadeCommandPort = async () => ({
      deletedFiles: [{ id: "file-1", s3Key: "org/org-1/file-1/a.mp3", mimeType: "audio/mpeg" }],
    });

    const failures = await deleteFolder(
      {
        db: makeFakeDb(),
        s3Storage: failingS3Storage,
        findFolderByIdQuery: makeFakeFindFolderById(),
        deleteFolderCascadeCommand,
        ...makeFakePermissionChecks(),
      },
      { id: "folder-1", scope },
    );

    expect(failures).toEqual([{ fileId: "file-1", error: expect.any(Error) }]);
  });
});
