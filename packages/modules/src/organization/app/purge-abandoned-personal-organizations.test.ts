import { expect, it } from "vitest";
import { makeFakeDb } from "../../drive/app/test-fixtures.js";
import { purgeAbandonedPersonalOrganizations } from "./purge-abandoned-personal-organizations";

it("deletes each space after its files and reports files left in storage", async () => {
  const calls: string[] = [];

  const failures = await purgeAbandonedPersonalOrganizations({
    db: makeFakeDb(),
    listAbandonedPersonalOrganizationsQuery: async () => [{ id: "org-1" }, { id: "org-2" }],
    deleteOrganizationFiles: async (id) => {
      calls.push(`files ${id}`);
      return id === "org-1" ? ["failed"] : [];
    },
    deleteOrganizationCommand: async (_db, id) => {
      calls.push(`space ${id}`);
    },
  });

  expect(calls).toEqual(["files org-1", "space org-1", "files org-2", "space org-2"]);
  expect(failures).toEqual(["failed"]);
});
