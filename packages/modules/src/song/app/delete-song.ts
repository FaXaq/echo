import type { KyselyDB } from "@echo/db";
import { notFound } from "@echo/errors";
import { deleteFileObjects } from "@echo/modules/drive/app";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { DeleteSongCommandPort } from "../infrastructure/delete-song.command.port.js";

export type DeleteSongFileFailure = { fileId: string; error: unknown };

export async function deleteSong(
  deps: {
    db: KyselyDB;
    deleteSongCommand: DeleteSongCommandPort;
    s3Storage: S3StoragePort;
  },
  input: { id: string; deleteFiles: boolean; scope: OrganizationScope },
): Promise<DeleteSongFileFailure[]> {
  const deleted = await deps.deleteSongCommand(deps.db, input.scope, {
    id: input.id,
    deleteFiles: input.deleteFiles,
  });
  if (!deleted) throw notFound("Song");

  return deleteFileObjects(deps, deleted.deletedFiles);
}
