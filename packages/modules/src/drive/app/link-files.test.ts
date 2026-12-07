import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@echo/errors";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import type { InsertLinksCommandPort } from "../infrastructure/index.js";
import { linkFiles } from "./link-files.js";
import {
  makeFakeDb,
  makeFakeEventExistsInOrganization,
  makeFakeFileRecord,
  makeFakePermissionChecks,
  makeFakeSongExistsInOrganization,
} from "./test-fixtures.js";

const scope = createOrganizationScope("org-1");

function makeDeps(
  overrides: Partial<Parameters<typeof linkFiles>[0]> = {},
  onInsert?: (input: Parameters<InsertLinksCommandPort>[2]) => void,
) {
  return {
    db: makeFakeDb(),
    findFilesByIdsQuery: async (_db: unknown, _scope: unknown, input: { ids: string[] }) =>
      input.ids.map((id) => makeFakeFileRecord({ id })),
    eventExistsInOrganizationQuery: makeFakeEventExistsInOrganization(),
    songExistsInOrganizationQuery: makeFakeSongExistsInOrganization(),
    insertLinksCommand: (async (_db, _scope, input) => {
      onInsert?.(input);
    }) satisfies InsertLinksCommandPort,
    ...makeFakePermissionChecks(),
    ...overrides,
  };
}

const input = {
  fileIds: ["file-1", "file-2"],
  place: { kind: "event", id: "event-1" } as const,
  userId: "user-1",
  scope,
};

describe("linkFiles", () => {
  it("rejects a member without drive:update permission", async () => {
    const deps = makeDeps(
      makeFakePermissionChecks({
        userHasPermissionInOrganization: async () => ({ success: false, error: null, role: null }),
      }),
    );
    await expect(linkFiles(deps, input)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("throws NotFoundError for a foreign event", async () => {
    const deps = makeDeps({
      eventExistsInOrganizationQuery: makeFakeEventExistsInOrganization(false),
    });
    await expect(linkFiles(deps, input)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws NotFoundError when a file is not in the organization", async () => {
    const deps = makeDeps({
      findFilesByIdsQuery: async () => [makeFakeFileRecord({ id: "file-1" })],
    });
    await expect(linkFiles(deps, input)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("links each distinct file once", async () => {
    const inserted: Parameters<InsertLinksCommandPort>[2][] = [];
    await linkFiles(
      makeDeps({}, (command) => inserted.push(command)),
      { ...input, fileIds: ["file-1", "file-2", "file-1"] },
    );
    expect(inserted).toEqual([
      { fileIds: ["file-1", "file-2"], place: input.place, linkedBy: "user-1" },
    ]);
  });
});
