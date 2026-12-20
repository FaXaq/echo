import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@echo/errors";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import { searchDrive } from "./search-drive.js";
import {
  makeFakeDb,
  makeFakeFileRecord,
  makeFakeFolderRecord,
  makeFakePermissionChecks,
} from "./test-fixtures.js";
import type { SearchDriveQueryPort } from "../infrastructure/index.js";

const scope = createOrganizationScope("org-1");

describe("searchDrive", () => {
  it("rejects a member without drive:read permission", async () => {
    const searchDriveQuery: SearchDriveQueryPort = async () => ({ folders: [], files: [] });

    await expect(
      searchDrive(
        {
          db: makeFakeDb(),
          searchDriveQuery,
          ...makeFakePermissionChecks({
            userHasPermissionInOrganization: async () => ({
              success: false,
              error: null,
              role: null,
            }),
          }),
        },
        { scope, query: "demo" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("returns matched folders and files with their location path", async () => {
    const searchDriveQuery: SearchDriveQueryPort = async () => ({
      folders: [
        { ...makeFakeFolderRecord({ name: "Demos" }), path: ["Albums"], rootManaged: false },
      ],
      files: [
        {
          ...makeFakeFileRecord({ id: "file-1" }),
          folderId: "folder-1",
          path: ["Albums", "Demos"],
          rootManaged: false,
        },
      ],
    });

    const result = await searchDrive(
      { db: makeFakeDb(), searchDriveQuery, ...makeFakePermissionChecks() },
      { scope, query: "demo" },
    );

    expect(result.folders).toEqual([expect.objectContaining({ name: "Demos", path: ["Albums"] })]);
    expect(result.files).toEqual([
      expect.objectContaining({ id: "file-1", path: ["Albums", "Demos"] }),
    ]);
  });
});
