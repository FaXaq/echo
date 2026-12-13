import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { FindFolderByIdQueryPort, MoveFilesCommandPort } from "../infrastructure/index.js";

// Only the link to fromFolderId is removed: the files stay in their other folders.
export async function moveFiles(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    findFolderByIdQuery: FindFolderByIdQueryPort;
    moveFilesCommand: MoveFilesCommandPort;
  },
  input: {
    ids: string[];
    fromFolderId: string | null;
    toFolderId: string | null;
    scope: OrganizationScope;
  },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["update"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "update" });

  if (input.toFolderId !== null) {
    const folder = await deps.findFolderByIdQuery(deps.db, input.scope, { id: input.toFolderId });
    if (!folder) throw notFound("Folder");
  }

  return deps.moveFilesCommand(deps.db, input.scope, {
    ids: input.ids,
    fromFolderId: input.fromFolderId,
    toFolderId: input.toFolderId,
  });
}
