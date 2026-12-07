import { toDeletedFile } from "@echo/modules/drive/infrastructure";
import type { DeleteSongCommandPortFactory } from "./delete-song.command.port.js";

export const deleteSongCommandFactory: DeleteSongCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const deletedFiles = input.deleteFiles
        ? await trx
            .deleteFrom("file")
            .where("home_song_id", "=", input.id)
            .where("organization_id", "=", scope.organizationId)
            .returning(["id", "s3_key", "mime_type"])
            .execute()
        : [];

      const result = await trx
        .deleteFrom("song")
        .where("id", "=", input.id)
        .where("organization_id", "=", scope.organizationId)
        .executeTakeFirst();

      if (result.numDeletedRows === 0n) return null;
      return { deletedFiles: deletedFiles.map(toDeletedFile) };
    });
  };
