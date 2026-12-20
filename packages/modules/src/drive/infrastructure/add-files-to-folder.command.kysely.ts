import type { AddFilesToFolderCommandPortFactory } from "./add-files-to-folder.command.port.js";

export const addFilesToFolderCommandFactory: AddFilesToFolderCommandPortFactory =
  () => async (db, scope, input) => {
    await db
      .insertInto("folder_file")
      .columns(["folder_id", "file_id"])
      .expression((eb) =>
        eb
          .selectFrom("file")
          .innerJoin("folder", "folder.organization_id", "file.organization_id")
          .select(["folder.id as folder_id", "file.id as file_id"])
          .where("folder.id", "=", input.folderId)
          .where("file.id", "in", input.ids)
          .where("file.organization_id", "=", scope.organizationId),
      )
      .onConflict((oc) => oc.doNothing())
      .execute();
  };
