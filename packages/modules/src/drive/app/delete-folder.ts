import type { KyselyDB } from "@echo/db";
import { conflict, forbidden, notFound } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type {
  DeleteFolderCascadeCommandPort,
  FindFolderByIdQueryPort,
} from "../infrastructure/index.js";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import { deleteFileObjects } from "./delete-file-objects.js";

export async function deleteFolder(
  deps: {
    db: KyselyDB;
    s3Storage: S3StoragePort;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    findFolderByIdQuery: FindFolderByIdQueryPort;
    deleteFolderCascadeCommand: DeleteFolderCascadeCommandPort;
  },
  input: { id: string; scope: OrganizationScope },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["delete"] },
  });
  if (!success) throw forbidden({ entity: "Folder", action: "delete" });

  const folder = await deps.findFolderByIdQuery(deps.db, input.scope, { id: input.id });
  if (!folder) throw notFound("Folder");
  if (folder.managed) throw conflict("This folder can't be deleted from the Drive");

  const result = await deps.deleteFolderCascadeCommand(deps.db, input.scope, { id: input.id });
  if (!result) throw notFound("Folder");

  return deleteFileObjects(deps.s3Storage, result.deletedFiles);
}
