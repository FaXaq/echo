import type { InsertPendingFileCommandPortFactory } from "./insert-pending-file.command.port.js";
import { toFileRecord } from "./map-file.js";

export const insertPendingFileCommandFactory: InsertPendingFileCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const row = await trx
        .insertInto("file")
        .values({
          id: input.id,
          organization_id: scope.organizationId,
          uploaded_by: input.uploadedBy,
          kind: input.kind,
          mime_type: input.mimeType,
          size_bytes: input.sizeBytes,
          duration_seconds: input.durationSeconds,
          width: input.width,
          height: input.height,
          filename: input.originalFilename,
          original_filename: input.originalFilename,
          s3_key: input.s3Key,
          status: "pending",
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      if (input.folderId !== null) {
        await trx
          .insertInto("folder_file")
          .values({ folder_id: input.folderId, file_id: input.id })
          .execute();
      }

      const { name } = await trx
        .selectFrom("user")
        .select("name")
        .where("user.id", "=", row.uploaded_by)
        .executeTakeFirstOrThrow();

      return toFileRecord({ ...row, uploaded_by_name: name });
    });
  };
