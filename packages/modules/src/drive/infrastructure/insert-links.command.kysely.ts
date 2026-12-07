import type { InsertLinksCommandPortFactory } from "./insert-links.command.port.js";

export const insertLinksCommandFactory: InsertLinksCommandPortFactory =
  () =>
  async (db, _scope, { fileIds, place, linkedBy }) => {
    if (fileIds.length === 0) return;

    if (place.kind === "event") {
      await db
        .insertInto("event_file")
        .values(
          fileIds.map((fileId) => ({ event_id: place.id, file_id: fileId, linked_by: linkedBy })),
        )
        .onConflict((oc) => oc.doNothing())
        .execute();
    } else {
      await db
        .insertInto("song_file")
        .values(
          fileIds.map((fileId) => ({ song_id: place.id, file_id: fileId, linked_by: linkedBy })),
        )
        .onConflict((oc) => oc.doNothing())
        .execute();
    }
  };
