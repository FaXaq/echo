import type { PreviewFolderDeleteQueryPortFactory } from "./preview-folder-delete.query.port.js";
import { selectFolderAndDescendantIds } from "./common.js";

export const previewFolderDeleteQueryFactory: PreviewFolderDeleteQueryPortFactory =
  () => async (db, scope, input) => {
    const folderIds = await selectFolderAndDescendantIds(db, scope, input.id);
    if (folderIds.length === 0) return { fileCount: 0 };

    const row = await db
      .selectFrom("file")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("folder_id", "in", folderIds)
      .where("organization_id", "=", scope.organizationId)
      .where("status", "=", "uploaded")
      .executeTakeFirstOrThrow();
    return { fileCount: Number(row.count) };
  };
