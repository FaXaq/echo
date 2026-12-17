import type { KyselyDB } from "@echo/db";

export async function deleteOrganizationCommand(db: KyselyDB, organizationId: string) {
  await db.deleteFrom("organization").where("id", "=", organizationId).execute();
}
