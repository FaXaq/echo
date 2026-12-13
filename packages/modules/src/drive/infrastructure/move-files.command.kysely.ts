import { addFilesToFolderCommandFactory } from "./add-files-to-folder.command.kysely.js";
import { isInNoFolder } from "./common.js";
import type { MoveFilesCommandPortFactory } from "./move-files.command.port.js";

const addFilesToFolder = addFilesToFolderCommandFactory();

export const moveFilesCommandFactory: MoveFilesCommandPortFactory =
  () =>
  async (db, scope, { ids, fromFolderId, toFolderId }) => {
    return db.transaction().execute(async (trx) => {
      if (toFolderId !== null) await addFilesToFolder(trx, scope, { ids, folderId: toFolderId });

      if (fromFolderId !== null && fromFolderId !== toFolderId) {
        await trx
          .deleteFrom("folder_file")
          .using("folder")
          .whereRef("folder.id", "=", "folder_file.folder_id")
          .where("folder.organization_id", "=", scope.organizationId)
          .where("folder_file.folder_id", "=", fromFolderId)
          .where("folder_file.file_id", "in", ids)
          .execute();
      }

      const { files_at_root } = await trx
        .selectFrom("file")
        .select((eb) => eb.fn.countAll().as("files_at_root"))
        .where("file.id", "in", ids)
        .where("file.organization_id", "=", scope.organizationId)
        .where(isInNoFolder)
        .executeTakeFirstOrThrow();

      return { filesAtRoot: Number(files_at_root) };
    });
  };
