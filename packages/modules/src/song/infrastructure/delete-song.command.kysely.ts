import { deleteManagedFolder } from "@echo/modules/drive/infrastructure";
import type { DeleteSongCommandPortFactory } from "./delete-song.command.port.js";

export const deleteSongCommandFactory: DeleteSongCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const song = await trx
        .deleteFrom("song")
        .where("id", "=", input.id)
        .where("organization_id", "=", scope.organizationId)
        .returning("folder_id")
        .executeTakeFirst();
      if (!song) return null;

      return {
        deletedFiles: await deleteManagedFolder(trx, scope, { id: song.folder_id }),
      };
    });
  };
