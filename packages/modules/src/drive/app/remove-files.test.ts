import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@echo/errors";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import type { Place } from "../domain/index.js";
import type { DeleteFilesCommandPort, DeleteLinksCommandPort } from "../infrastructure/index.js";
import { removeFiles, splitRemoval } from "./remove-files.js";
import {
  makeFakeDb,
  makeFakeFileRecord,
  makeFakePermissionChecks,
  makeFakeS3Storage,
} from "./test-fixtures.js";

const scope = createOrganizationScope("org-1");
const concert: Place = { kind: "event", id: "event-1" };

const homedOnConcert = makeFakeFileRecord({ id: "homed", s3Key: "homed.mp3", home: concert });
const shortcutOnConcert = makeFakeFileRecord({
  id: "shortcut",
  home: { kind: "folder", id: "demos" },
});

function makeDeps(
  overrides: Partial<{
    deleteLinksCommand: DeleteLinksCommandPort;
    deleteFilesCommand: DeleteFilesCommandPort;
  }> = {},
  deletedKeys: string[] = [],
) {
  return {
    db: makeFakeDb(),
    s3Storage: {
      ...makeFakeS3Storage(),
      deleteObject: async (key: string) => {
        deletedKeys.push(key);
      },
    },
    findFilesByIdsQuery: async () => [homedOnConcert, shortcutOnConcert],
    deleteLinksCommand: (async (_db, _scope, { fileIds }) =>
      fileIds) satisfies DeleteLinksCommandPort,
    deleteFilesCommand: (async (_db, _scope, { fileIds }) =>
      fileIds.map((id) => ({
        id,
        s3Key: `${id}.mp3`,
        mimeType: "audio/mpeg",
      }))) satisfies DeleteFilesCommandPort,
    ...makeFakePermissionChecks(),
    ...overrides,
  };
}

describe("splitRemoval", () => {
  it("deletes files removed from their home and unlinks shortcuts", () => {
    expect(splitRemoval([homedOnConcert, shortcutOnConcert], concert)).toEqual({
      unlinkIds: ["shortcut"],
      deleteIds: ["homed"],
    });
  });

  it("deletes files removed from the folder they live in", () => {
    const folder: Place = { kind: "folder", id: "demos" };
    expect(splitRemoval([shortcutOnConcert], folder)).toEqual({
      unlinkIds: [],
      deleteIds: ["shortcut"],
    });
  });

  it("never touches a file that is neither home nor linkable here", () => {
    const otherFolder: Place = { kind: "folder", id: "other" };
    expect(splitRemoval([shortcutOnConcert], otherFolder)).toEqual({
      unlinkIds: [],
      deleteIds: [],
    });
  });
});

describe("removeFiles", () => {
  const input = { fileIds: ["homed", "shortcut"], place: concert, scope };

  it("rejects a member without drive:delete permission", async () => {
    const deps = {
      ...makeDeps(),
      ...makeFakePermissionChecks({
        userHasPermissionInOrganization: async () => ({ success: false, error: null, role: null }),
      }),
    };
    await expect(removeFiles(deps, input)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("throws NotFoundError when nothing was removed", async () => {
    const deps = makeDeps({
      deleteLinksCommand: async () => [],
      deleteFilesCommand: async () => [],
    });
    await expect(removeFiles(deps, input)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("unlinks shortcuts and deletes homed files with their storage objects", async () => {
    const deletedKeys: string[] = [];
    const result = await removeFiles(makeDeps({}, deletedKeys), input);
    expect(result).toEqual({
      removedFileIds: ["shortcut", "homed"],
      deletedFileIds: ["homed"],
      failures: [],
    });
    expect(deletedKeys).toEqual(["homed.mp3"]);
  });
});
