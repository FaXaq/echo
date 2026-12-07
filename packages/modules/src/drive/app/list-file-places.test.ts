import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@echo/errors";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import type { FilePlaces } from "../infrastructure/index.js";
import { listFilePlaces } from "./list-file-places.js";
import { makeFakeDb, makeFakePermissionChecks } from "./test-fixtures.js";

const scope = createOrganizationScope("org-1");
const labels: Record<string, FilePlaces> = {
  "file-1": { home: { place: { kind: "root" }, path: [] }, links: [] },
};

describe("listFilePlaces", () => {
  it("rejects a member without drive:read permission", async () => {
    await expect(
      listFilePlaces(
        {
          db: makeFakeDb(),
          listFilePlacesQuery: async () => labels,
          ...makeFakePermissionChecks({
            userHasPermissionInOrganization: async () => ({
              success: false,
              error: null,
              role: null,
            }),
          }),
        },
        { fileIds: ["file-1"], scope },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("returns each file's place labels", async () => {
    await expect(
      listFilePlaces(
        {
          db: makeFakeDb(),
          listFilePlacesQuery: async () => labels,
          ...makeFakePermissionChecks(),
        },
        { fileIds: ["file-1"], scope },
      ),
    ).resolves.toEqual(labels);
  });
});
