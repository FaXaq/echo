import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import { uniqueFolderName } from "../domain/index.js";
import { deleteFolderTree } from "./delete-folder-tree.js";

/*
 * Folders owned by another module, which stores their id. These helpers must run in the transaction
 * that writes the owner, so they are infrastructure-only and have no port.
 */

async function selectSiblingNames(trx: KyselyDB, parentFolderId: string, exceptId?: string) {
  const rows = await trx
    .selectFrom("folder")
    .select(["id", "name"])
    .where("parent_folder_id", "=", parentFolderId)
    .execute();
  return rows.filter((row) => row.id !== exceptId).map((row) => row.name);
}

export async function createManagedRoots(
  db: KyselyDB,
  scope: OrganizationScope,
  input: { names: string[] },
) {
  await db
    .insertInto("folder")
    .values(
      input.names.map((name) => ({
        id: crypto.randomUUID(),
        organization_id: scope.organizationId,
        name,
        managed: true,
      })),
    )
    .execute();
}

async function selectManagedRootId(trx: KyselyDB, scope: OrganizationScope, name: string) {
  const root = await trx
    .selectFrom("folder")
    .select("id")
    .where("organization_id", "=", scope.organizationId)
    .where("parent_folder_id", "is", null)
    .where("managed", "=", true)
    .where("name", "=", name)
    .executeTakeFirstOrThrow();
  return root.id;
}

export async function createManagedFolder(
  trx: KyselyDB,
  scope: OrganizationScope,
  input: { rootName: string; name: string },
) {
  const parentFolderId = await selectManagedRootId(trx, scope, input.rootName);

  const id = crypto.randomUUID();
  await trx
    .insertInto("folder")
    .values({
      id,
      organization_id: scope.organizationId,
      parent_folder_id: parentFolderId,
      name: uniqueFolderName(input.name, await selectSiblingNames(trx, parentFolderId)),
      managed: true,
    })
    .execute();
  return id;
}

export async function renameManagedFolder(
  trx: KyselyDB,
  scope: OrganizationScope,
  input: { id: string; name: string },
) {
  const folder = await trx
    .selectFrom("folder")
    .select("parent_folder_id")
    .where("id", "=", input.id)
    .where("organization_id", "=", scope.organizationId)
    .executeTakeFirstOrThrow();
  const siblingNames = folder.parent_folder_id
    ? await selectSiblingNames(trx, folder.parent_folder_id, input.id)
    : [];

  await trx
    .updateTable("folder")
    .set({ name: uniqueFolderName(input.name, siblingNames), updated_at: new Date() })
    .where("id", "=", input.id)
    .execute();
}

/* Call once the owner is deleted: its foreign key blocks deleting the folder before that. */
export async function deleteManagedFolder(
  trx: KyselyDB,
  scope: OrganizationScope,
  input: { id: string },
) {
  return (await deleteFolderTree(trx, scope, input)) ?? [];
}
