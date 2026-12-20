import type { ClearSongFileRoleCommandPortFactory } from "./clear-song-file-role.command.port.js";

export const clearSongFileRoleCommandFactory: ClearSongFileRoleCommandPortFactory =
  () => async (db, scope, input) => {
    const result = await db
      .deleteFrom("song_file")
      .where("file_id", "=", input.fileId)
      .where("song_id", "in", (eb) =>
        eb
          .selectFrom("song")
          .select("song.id")
          .where("song.id", "=", input.songId)
          .where("song.organization_id", "=", scope.organizationId),
      )
      .executeTakeFirst();

    return result.numDeletedRows > 0n;
  };
