import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type {
  AddFilesToFolderCommandPort,
  FindFolderByIdQueryPort,
} from "../infrastructure/index.js";

export async function addFilesToFolder(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    findFolderByIdQuery: FindFolderByIdQueryPort;
    addFilesToFolderCommand: AddFilesToFolderCommandPort;
  },
  input: { ids: string[]; folderId: string; scope: OrganizationScope },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["update"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "update" });

  const folder = await deps.findFolderByIdQuery(deps.db, input.scope, { id: input.folderId });
  if (!folder) throw notFound("Folder");

  await deps.addFilesToFolderCommand(deps.db, input.scope, {
    ids: input.ids,
    folderId: input.folderId,
  });
}
