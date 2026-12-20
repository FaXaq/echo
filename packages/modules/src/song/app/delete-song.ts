import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import { deleteFileObjects } from "@echo/modules/drive/app";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { DeleteSongCommandPort } from "../infrastructure/delete-song.command.port.js";

export async function deleteSong(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    deleteSongCommand: DeleteSongCommandPort;
    s3Storage: S3StoragePort;
  },
  input: { id: string; scope: OrganizationScope },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["delete"], song: ["delete"] },
  });
  if (!success) throw forbidden({ entity: "Song", action: "delete" });

  const result = await deps.deleteSongCommand(deps.db, input.scope, { id: input.id });
  if (!result) throw notFound("Song");

  return deleteFileObjects(deps.s3Storage, result.deletedFiles);
}
