import type { KyselyDB } from "@echo/db";
import { forbidden } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { PreviewFolderDeletionQueryPort } from "../infrastructure/index.js";

export async function previewFolderDeletion(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    previewFolderDeletionQuery: PreviewFolderDeletionQueryPort;
  },
  input: { ids: string[]; scope: OrganizationScope },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["read"] },
  });
  if (!success) throw forbidden({ entity: "Folder", action: "read" });

  return deps.previewFolderDeletionQuery(deps.db, input.scope, { ids: input.ids });
}
