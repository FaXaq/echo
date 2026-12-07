import type { DeleteLinksCommandPortFactory } from "./delete-links.command.port.js";

export const deleteLinksCommandFactory: DeleteLinksCommandPortFactory =
  () =>
  async (db, scope, { fileIds, place }) => {
    if (fileIds.length === 0) return [];

    const homeColumn = place.kind === "event" ? "home_event_id" : "home_song_id";
    const linkedElsewhere = db
      .selectFrom("file")
      .select("file.id")
      .where("file.id", "in", fileIds)
      .where("file.organization_id", "=", scope.organizationId)
      .where((eb) => eb(homeColumn, "is", null).or(homeColumn, "!=", place.id));

    const rows =
      place.kind === "event"
        ? await db
            .deleteFrom("event_file")
            .where("event_id", "=", place.id)
            .where("file_id", "in", linkedElsewhere)
            .returning("file_id")
            .execute()
        : await db
            .deleteFrom("song_file")
            .where("song_id", "=", place.id)
            .where("file_id", "in", linkedElsewhere)
            .returning("file_id")
            .execute();
    return rows.map((row) => row.file_id);
  };
