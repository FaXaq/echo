import type { UpdateSongCommandPortFactory } from "./update-song.command.port.js";
import { renameManagedFolder } from "@echo/modules/drive/infrastructure";
import { makeSelectSongByIdQuery } from "./common.js";
import { toSong } from "./map-song.js";

export const updateSongCommandFactory: UpdateSongCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const song = await trx
        .selectFrom("song")
        .select(["title", "folder_id"])
        .where("id", "=", input.id)
        .where("organization_id", "=", scope.organizationId)
        .forNoKeyUpdate()
        .executeTakeFirst();
      if (!song) return null;

      await trx
        .updateTable("song")
        .set({
          title: input.title,
          artist: input.artist,
          bpm: input.bpm,
          key: input.key,
          type: input.type,
          updated_by: input.userId,
          updated_at: new Date(),
        })
        .where("id", "=", input.id)
        .execute();

      if (input.title !== song.title) {
        await renameManagedFolder(trx, scope, { id: song.folder_id, name: input.title });
      }

      const row = await makeSelectSongByIdQuery(trx)(scope, input.id);

      return toSong(row);
    });
  };
