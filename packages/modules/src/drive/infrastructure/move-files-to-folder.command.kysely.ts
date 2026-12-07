import type { MoveFilesToFolderCommandPortFactory } from "./move-files-to-folder.command.port.js";

export const moveFilesToFolderCommandFactory: MoveFilesToFolderCommandPortFactory =
  () => async (db, scope, input) => {
    const result = await db
      .updateTable("file")
      .set({
        folder_id: input.folderId,
        home_event_id: null,
        home_song_id: null,
        updated_at: new Date(),
      })
      .where("id", "in", input.ids)
      .where("organization_id", "=", scope.organizationId)
      .executeTakeFirst();
    return Number(result.numUpdatedRows) === input.ids.length;
  };
