import type { KyselyDB } from "@echo/db";

/* Deletes the personal spaces of deleted users, files first so no stored object is left behind */
export async function purgeAbandonedPersonalOrganizations<Failure>(deps: {
  db: KyselyDB;
  listAbandonedPersonalOrganizationsQuery: (db: KyselyDB) => Promise<{ id: string }[]>;
  deleteOrganizationFiles: (organizationId: string) => Promise<Failure[]>;
  deleteOrganizationCommand: (db: KyselyDB, organizationId: string) => Promise<void>;
}) {
  const failures: Failure[] = [];
  for (const { id } of await deps.listAbandonedPersonalOrganizationsQuery(deps.db)) {
    failures.push(...(await deps.deleteOrganizationFiles(id)));
    await deps.deleteOrganizationCommand(deps.db, id);
  }
  return failures;
}
