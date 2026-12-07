import type { InsertPendingFileCommandPortFactory } from "./insert-pending-file.command.port.js";
import { insertLinksCommandFactory } from "./insert-links.command.kysely.js";
import { toFileRecord } from "./map-file.js";

export const insertPendingFileCommandFactory: InsertPendingFileCommandPortFactory =
  () => async (db, scope, input) => {
    const row = await db.transaction().execute(async (trx) => {
      const inserted = await trx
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
          folder_id: input.place.kind === "folder" ? input.place.id : null,
          home_event_id: input.place.kind === "event" ? input.place.id : null,
          home_song_id: input.place.kind === "song" ? input.place.id : null,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      if (input.place.kind === "event" || input.place.kind === "song") {
        await insertLinksCommandFactory()(trx, scope, {
          fileIds: [inserted.id],
          place: input.place,
          linkedBy: input.uploadedBy,
        });
      }
      return inserted;
    });

    const { name } = await db
      .selectFrom("user")
      .select("name")
      .where("user.id", "=", row.uploaded_by)
      .executeTakeFirstOrThrow();

    return toFileRecord({ ...row, uploaded_by_name: name });
  };
