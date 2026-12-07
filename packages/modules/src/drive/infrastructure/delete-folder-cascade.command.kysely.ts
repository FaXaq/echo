import type { DeleteFolderCascadeCommandPortFactory } from "./delete-folder-cascade.command.port.js";
import { selectFolderAndDescendantIds } from "./common.js";
import { toDeletedFile } from "./map-file.js";

export const deleteFolderCascadeCommandFactory: DeleteFolderCascadeCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const folderIds = await selectFolderAndDescendantIds(trx, scope, input.id);
      if (folderIds.length === 0) return null;

      const files = await trx
        .deleteFrom("file")
        .where("folder_id", "in", folderIds)
        .returning(["id", "s3_key", "mime_type"])
        .execute();

      await trx
        .deleteFrom("folder")
        .where("id", "=", input.id)
        .where("organization_id", "=", scope.organizationId)
        .execute();

      return { files: files.map(toDeletedFile) };
    });
  };
