import type { KyselyDB } from "@echo/db";
import { forbidden } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { ListFoldersOfFilesQueryPort } from "../infrastructure/index.js";

export async function listFoldersOfFiles(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    listFoldersOfFilesQuery: ListFoldersOfFilesQueryPort;
  },
  input: { ids: string[]; scope: OrganizationScope },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["read"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "read" });

  return deps.listFoldersOfFilesQuery(deps.db, input.scope, { ids: input.ids });
}
