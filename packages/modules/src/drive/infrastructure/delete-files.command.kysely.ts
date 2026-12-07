import type { DeleteFilesCommandPortFactory } from "./delete-files.command.port.js";
import { toDeletedFile } from "./map-file.js";

export const deleteFilesCommandFactory: DeleteFilesCommandPortFactory =
  () => async (db, scope, input) => {
    if (input.fileIds.length === 0) return [];

    const rows = await db
      .deleteFrom("file")
      .where("id", "in", input.fileIds)
      .where("organization_id", "=", scope.organizationId)
      .returning(["id", "s3_key", "mime_type"])
      .execute();
    return rows.map(toDeletedFile);
  };
