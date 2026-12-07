import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import { eventFolderName, type PlaceLabel } from "../domain/index.js";
import { selectFolderPaths } from "./common.js";
import type { FilePlaces, ListFilePlacesQueryPortFactory } from "./list-file-places.query.port.js";

export const selectFilePlaces = async (
  db: KyselyDB,
  scope: OrganizationScope,
  fileIds: string[],
) => {
  const byFile: Record<string, FilePlaces> = {};
  if (fileIds.length === 0) return byFile;

  const [files, eventRows, songRows] = await Promise.all([
    db
      .selectFrom("file")
      .select(["id", "folder_id", "home_event_id", "home_song_id"])
      .where("id", "in", fileIds)
      .where("organization_id", "=", scope.organizationId)
      .execute(),
    db
      .selectFrom("event_file")
      .innerJoin("calendar_event", "calendar_event.id", "event_file.event_id")
      .select([
        "event_file.file_id",
        "calendar_event.id",
        "calendar_event.title",
        "calendar_event.start_date",
      ])
      .where("event_file.file_id", "in", fileIds)
      .where("calendar_event.organization_id", "=", scope.organizationId)
      .orderBy("event_file.linked_at")
      .execute(),
    db
      .selectFrom("song_file")
      .innerJoin("song", "song.id", "song_file.song_id")
      .select(["song_file.file_id", "song.id", "song.title"])
      .where("song_file.file_id", "in", fileIds)
      .where("song.organization_id", "=", scope.organizationId)
      .orderBy("song_file.linked_at")
      .execute(),
  ]);

  const folderPaths = await selectFolderPaths(
    db,
    scope,
    files.flatMap((file) => (file.folder_id === null ? [] : [file.folder_id])),
  );

  for (const file of files) {
    const events = eventRows
      .filter((row) => row.file_id === file.id)
      .map((row): PlaceLabel => ({
        place: { kind: "event", id: row.id },
        path: ["Events", eventFolderName({ title: row.title, startDate: row.start_date })],
      }));
    const songs = songRows
      .filter((row) => row.file_id === file.id)
      .map((row): PlaceLabel => ({
        place: { kind: "song", id: row.id },
        path: ["Songs", row.title],
      }));
    const links = [...events, ...songs];
    const homeLink = links.find(
      ({ place }) =>
        (place.kind === "event" && place.id === file.home_event_id) ||
        (place.kind === "song" && place.id === file.home_song_id),
    );

    const home: PlaceLabel =
      homeLink ??
      (file.folder_id === null
        ? { place: { kind: "root" }, path: [] }
        : {
            place: { kind: "folder", id: file.folder_id },
            path: (folderPaths.get(file.folder_id) ?? []).map((segment) => segment.name),
          });

    byFile[file.id] = { home, links: links.filter((link) => link !== homeLink) };
  }
  return byFile;
};

export const listFilePlacesQueryFactory: ListFilePlacesQueryPortFactory =
  () => (db, scope, input) =>
    selectFilePlaces(db, scope, input.fileIds);
