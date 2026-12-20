import { isOnlyInFolders, selectFolderAndDescendantIds } from "./common.js";
import type { PreviewFolderDeletionQueryPortFactory } from "./preview-folder-deletion.query.port.js";

export const previewFolderDeletionQueryFactory: PreviewFolderDeletionQueryPortFactory =
  () => async (db, scope, input) => {
    const folderIds = await selectFolderAndDescendantIds(db, scope, input.ids);
    if (folderIds.length === 0) return { subfolders: [], deletedFiles: [], keptFiles: [] };

    const subfolders = await db
      .selectFrom("folder")
      .select(["id", "name"])
      .where("id", "in", folderIds)
      .where("id", "not in", input.ids)
      .orderBy("name")
      .execute();

    const files = await db
      .selectFrom("file")
      .select((eb) => ["id", "filename", isOnlyInFolders(eb, folderIds).as("deleted")])
      .where("file.status", "=", "uploaded")
      .where("file.id", "in", (eb) =>
        eb.selectFrom("folder_file").select("file_id").where("folder_id", "in", folderIds),
      )
      .orderBy("filename")
      .execute();

    return {
      subfolders,
      deletedFiles: files.filter((file) => file.deleted),
      keptFiles: files.filter((file) => !file.deleted),
    };
  };
