import { describe, expect, it, vi } from "vitest";
import { makeDbAdapter } from "@echo/db";
import { ForbiddenError, NotFoundError } from "@echo/errors";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { DeleteCalendarEventCommandPort } from "../infrastructure/delete-calendar-event.command.port.js";
import { deleteEvent } from "./delete-event.js";

const scope = createOrganizationScope("org-1");

const { db } = makeDbAdapter({
  host: "localhost",
  port: 5432,
  user: "test",
  password: "test",
  name: "test",
});

const deletedFiles = [
  { id: "file-1", s3Key: "org/org-1/file-1/a.mp3", mimeType: "audio/mpeg" },
  { id: "file-2", s3Key: "org/org-1/file-2/b.mp3", mimeType: "audio/mpeg" },
];

const allow: CheckOrganizationPermission = async () => ({
  success: true,
  error: null,
  role: null,
});

const withoutDriveDelete: CheckOrganizationPermission = async ({ permissions }) => ({
  success: !("drive" in permissions),
  error: null,
  role: null,
});

function makeFakeS3Storage(deleteObject: S3StoragePort["deleteObject"]): S3StoragePort {
  return {
    createUploadUrl: async () => ({ url: "" }),
    createMultipartUpload: async () => ({ uploadId: "", partUrls: [] }),
    completeMultipartUpload: async () => {},
    abortMultipartUpload: async () => {},
    createDownloadUrl: async () => ({ url: "" }),
    headObject: async () => ({ exists: true, sizeBytes: 1 }),
    deleteObject,
  };
}

describe("deleteEvent", () => {
  it("deletes the S3 objects only once the rows are gone", async () => {
    const steps: string[] = [];
    const deleteCalendarEventCommand: DeleteCalendarEventCommandPort = async () => {
      steps.push("rows");
      return { deletedFiles };
    };

    const failures = await deleteEvent(
      {
        db,
        userHasPermissionInOrganization: allow,
        deleteCalendarEventCommand,
        s3Storage: makeFakeS3Storage(async (key) => {
          steps.push(key);
        }),
      },
      { id: "event-1", scope },
    );

    expect(steps).toEqual(["rows", ...deletedFiles.map((file) => file.s3Key)]);
    expect(failures).toEqual([]);
  });

  it("reports the files whose S3 object couldn't be deleted", async () => {
    const error = new Error("s3 down");

    const failures = await deleteEvent(
      {
        db,
        userHasPermissionInOrganization: allow,
        deleteCalendarEventCommand: async () => ({ deletedFiles }),
        s3Storage: makeFakeS3Storage(async (key) => {
          if (key === deletedFiles[1].s3Key) throw error;
        }),
      },
      { id: "event-1", scope },
    );

    expect(failures).toEqual([{ fileId: "file-2", error }]);
  });

  it("throws NotFoundError when it doesn't exist", async () => {
    await expect(
      deleteEvent(
        {
          db,
          userHasPermissionInOrganization: allow,
          deleteCalendarEventCommand: async () => null,
          s3Storage: makeFakeS3Storage(async () => {}),
        },
        { id: "missing", scope },
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("requires drive:delete, since the files are deleted too", async () => {
    const deleteCalendarEventCommand = vi.fn(async () => ({ deletedFiles: [] }));
    const deps = {
      db,
      userHasPermissionInOrganization: withoutDriveDelete,
      deleteCalendarEventCommand,
      s3Storage: makeFakeS3Storage(async () => {}),
    };

    await expect(deleteEvent(deps, { id: "event-1", scope })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(deleteCalendarEventCommand).not.toHaveBeenCalled();
  });
});
