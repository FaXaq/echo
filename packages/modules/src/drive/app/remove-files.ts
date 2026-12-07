import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import { samePlace, type FileRecord, type Place } from "../domain/index.js";
import type {
  DeleteFilesCommandPort,
  DeleteLinksCommandPort,
  FindFilesByIdsQueryPort,
} from "../infrastructure/index.js";
import { deleteFileObjects, type PurgeFailure } from "./delete-file-objects.js";

export function splitRemoval(files: FileRecord[], place: Place) {
  const unlinkIds: string[] = [];
  const deleteIds: string[] = [];
  const linkable = place.kind === "event" || place.kind === "song";

  for (const file of files) {
    if (samePlace(file.home, place)) deleteIds.push(file.id);
    else if (linkable) unlinkIds.push(file.id);
  }

  return { unlinkIds, deleteIds };
}

/* Removing a file from its home deletes it; removing it from any other event or song only unlinks it */
export async function removeFiles(
  deps: {
    db: KyselyDB;
    s3Storage: S3StoragePort;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    findFilesByIdsQuery: FindFilesByIdsQueryPort;
    deleteLinksCommand: DeleteLinksCommandPort;
    deleteFilesCommand: DeleteFilesCommandPort;
  },
  input: { fileIds: string[]; place: Place; scope: OrganizationScope },
): Promise<{ removedFileIds: string[]; deletedFileIds: string[]; failures: PurgeFailure[] }> {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["delete"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "delete" });

  const files = await deps.findFilesByIdsQuery(deps.db, input.scope, {
    ids: [...new Set(input.fileIds)],
  });
  const { place } = input;
  const { unlinkIds, deleteIds } = splitRemoval(files, place);

  const [unlinkedIds, deleted] = await Promise.all([
    place.kind === "event" || place.kind === "song"
      ? deps.deleteLinksCommand(deps.db, input.scope, { fileIds: unlinkIds, place })
      : [],
    deps.deleteFilesCommand(deps.db, input.scope, { fileIds: deleteIds }),
  ]);
  const deletedFileIds = deleted.map((file) => file.id);
  if (unlinkedIds.length + deletedFileIds.length === 0) throw notFound("File");

  const failures = await deleteFileObjects(deps, deleted);
  return { removedFileIds: [...unlinkedIds, ...deletedFileIds], deletedFileIds, failures };
}
