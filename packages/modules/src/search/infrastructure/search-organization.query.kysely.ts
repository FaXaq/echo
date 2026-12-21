import type { DB, KyselyDB } from "@echo/db";
import { toFileKind, withFolderPath } from "@echo/modules/drive/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import { expressionBuilder, sql, type NotNull, type QueryCreator } from "kysely";
import type { SearchResult, SearchResultType } from "../domain/index.js";
import { MATCH_RANK, matchRank } from "./match-rank.js";
import type {
  SearchOrganizationQueryInput,
  SearchOrganizationQueryPortFactory,
} from "./search-organization.query.port.js";

const RESULTS_PER_SOURCE = 5;

const distanceFromNow = sql<number | null>`abs(extract(epoch from start_date - now()))`;
const eb = expressionBuilder<DB, never>();
const noDistance = eb.cast<number | null>(eb.lit(null), "numeric");
const noFolder = eb.cast<string | null>(eb.lit(null), "text");

const selectCandidates = (
  db: QueryCreator<DB>,
  { organizationId }: OrganizationScope,
  { query, dateRange }: SearchOrganizationQueryInput,
) => {
  const eventsByTitle = db
    .selectFrom("calendar_event")
    .select((eb) => [
      eb.val<SearchResultType>("event").as("type"),
      eb.lit<number>(1).as("source"),
      "id",
      "title as label",
      noFolder.as("folder_id"),
      distanceFromNow.as("distance"),
      matchRank(eb.ref("title"), query).as("rank"),
    ])
    .where("organization_id", "=", organizationId);

  const songs = db
    .selectFrom("song")
    .select((eb) => [
      eb.val<SearchResultType>("song").as("type"),
      eb.lit<number>(2).as("source"),
      "id",
      "title as label",
      noFolder.as("folder_id"),
      noDistance.as("distance"),
      eb.fn
        .coalesce(
          matchRank(eb.ref("title"), query),
          eb
            .case()
            .when(matchRank(eb.ref("artist"), query), "is not", null)
            .then(eb.lit(MATCH_RANK.contains))
            .end(),
        )
        .as("rank"),
    ])
    .where("organization_id", "=", organizationId);

  const playlists = db
    .selectFrom("playlist")
    .select((eb) => [
      eb.val<SearchResultType>("playlist").as("type"),
      eb.lit<number>(3).as("source"),
      "id",
      "title as label",
      noFolder.as("folder_id"),
      noDistance.as("distance"),
      matchRank(eb.ref("title"), query).as("rank"),
    ])
    .where("organization_id", "=", organizationId);

  const folders = db
    .selectFrom("folder")
    .select((eb) => [
      eb.val<SearchResultType>("folder").as("type"),
      eb.lit<number>(4).as("source"),
      "id",
      "name as label",
      "parent_folder_id as folder_id",
      noDistance.as("distance"),
      matchRank(eb.ref("name"), query).as("rank"),
    ])
    .where("organization_id", "=", organizationId);

  const files = db
    .selectFrom("file")
    .leftJoin("folder_file", "folder_file.file_id", "file.id")
    .select((eb) => [
      eb.val<SearchResultType>("file").as("type"),
      eb.lit<number>(5).as("source"),
      "file.id",
      "file.filename as label",
      "folder_file.folder_id",
      noDistance.as("distance"),
      matchRank(eb.ref("file.filename"), query).as("rank"),
    ])
    .where("file.organization_id", "=", organizationId)
    .where("file.status", "=", "uploaded");

  const candidates = eventsByTitle
    .unionAll(songs)
    .unionAll(playlists)
    .unionAll(folders)
    .unionAll(files);
  if (!dateRange) return candidates;

  // Its own source, limited separately, so a busy month cannot hide an event named after it.
  const eventsByDate = db
    .selectFrom("calendar_event")
    .select((eb) => [
      eb.val<SearchResultType>("event").as("type"),
      eb.lit<number>(0).as("source"),
      "id",
      "title as label",
      noFolder.as("folder_id"),
      distanceFromNow.as("distance"),
      eb.lit(MATCH_RANK.exact).as("rank"),
    ])
    .where("organization_id", "=", organizationId)
    .where("start_date", "<", dateRange.to)
    .where((eb) =>
      eb.or([eb("end_date", ">", dateRange.from), eb("start_date", ">=", dateRange.from)]),
    );

  return candidates.unionAll(eventsByDate);
};

const selectHits = (db: KyselyDB, scope: OrganizationScope, input: SearchOrganizationQueryInput) =>
  withFolderPath(db, scope)
    .with("ranked", (qb) =>
      qb
        .selectFrom(selectCandidates(db, scope, input).as("candidate"))
        .leftJoin("folder_path", "folder_path.id", "candidate.folder_id")
        .selectAll("candidate")
        .select(["folder_path.path", "folder_path.root_managed"])
        .select((eb) =>
          eb.fn
            .agg<number>("row_number")
            .over((over) =>
              over
                .partitionBy("candidate.source")
                .orderBy("candidate.rank")
                .orderBy("candidate.distance")
                .orderBy("candidate.label")
                .orderBy("folder_path.path"),
            )
            .as("position"),
        )
        .where("candidate.type", "in", input.types)
        .where("candidate.rank", "is not", null),
    )
    .selectFrom("ranked")
    .leftJoin("calendar_event", "calendar_event.id", "ranked.id")
    .leftJoin("song", "song.id", "ranked.id")
    .leftJoin("folder", "folder.id", "ranked.id")
    .leftJoin("file", "file.id", "ranked.id")
    .select([
      "ranked.type",
      "ranked.id",
      "ranked.label",
      "ranked.folder_id",
      "ranked.path",
      "ranked.root_managed",
      "calendar_event.start_date",
      "calendar_event.end_date",
      "calendar_event.all_day",
      "song.artist",
      "folder.managed",
      "file.kind",
    ])
    .where("ranked.position", "<=", RESULTS_PER_SOURCE)
    .orderBy(["ranked.rank", "ranked.source", "ranked.position"])
    .$narrowType<
      | { type: "event"; start_date: NotNull; end_date: NotNull }
      | { type: "song" }
      | { type: "playlist" }
      | { type: "folder"; managed: NotNull }
      | { type: "file"; kind: NotNull }
    >()
    .execute();

type Hit = Awaited<ReturnType<typeof selectHits>>[number];

const toSearchResult = (hit: Hit): SearchResult => {
  const { id, label } = hit;
  const location = { path: hit.path ?? [], rootManaged: hit.root_managed ?? false };

  switch (hit.type) {
    case "event":
      return {
        type: "event",
        id,
        title: label,
        startDate: hit.start_date,
        endDate: hit.end_date,
        allDay: hit.all_day ?? false,
      };
    case "song":
      return { type: "song", id, title: label, artist: hit.artist };
    case "playlist":
      return { type: "playlist", id, title: label };
    case "folder":
      return {
        type: "folder",
        id,
        name: label,
        managed: hit.managed,
        parentFolderId: hit.folder_id,
        ...location,
      };
    case "file":
      return {
        type: "file",
        id,
        filename: label,
        kind: toFileKind(hit.kind),
        folderId: hit.folder_id,
        ...location,
      };
  }
};

export const searchOrganizationQueryFactory: SearchOrganizationQueryPortFactory =
  () => async (db, scope, input) => {
    const hits = await selectHits(db, scope, input);

    // An event matching by both date and title comes back twice.
    return hits
      .filter(
        (hit, index) => hit.type !== "event" || hits.findIndex(({ id }) => id === hit.id) === index,
      )
      .map(toSearchResult);
  };
