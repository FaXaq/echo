import type { SetSongFileRoleCommandPortFactory } from "./set-song-file-role.command.port.js";

export const setSongFileRoleCommandFactory: SetSongFileRoleCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      // Locks the song so that two files can't be given the same version.
      const song = await trx
        .selectFrom("song")
        .select("folder_id")
        .where("id", "=", input.songId)
        .where("organization_id", "=", scope.organizationId)
        .forNoKeyUpdate()
        .executeTakeFirst();
      if (!song) return false;

      const link = await trx
        .selectFrom("folder_file")
        .select("file_id")
        .where("folder_id", "=", song.folder_id)
        .where("file_id", "=", input.fileId)
        .executeTakeFirst();
      if (!link) return false;

      const tags = await trx
        .selectFrom("song_file")
        .select(["file_id", "version"])
        .where("song_id", "=", input.songId)
        .where("role", "=", input.role)
        .execute();
      if (tags.some((tag) => tag.file_id === input.fileId)) return true;

      const tag = {
        role: input.role,
        version: Math.max(0, ...tags.map(({ version }) => version ?? 0)) + 1,
        linked_at: new Date(),
        linked_by: input.linkedBy,
      };
      await trx
        .insertInto("song_file")
        .values({
          song_id: input.songId,
          folder_id: song.folder_id,
          file_id: input.fileId,
          ...tag,
        })
        .onConflict((oc) => oc.columns(["song_id", "file_id"]).doUpdateSet(tag))
        .execute();
      return true;
    });
  };
