import type { KyselyDB } from "@echo/db";
import { toFileKind, withFolderPath } from "@echo/modules/drive/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import { sql, type NotNull } from "kysely";
import type { SearchDateRange, SearchResult, SearchResultType } from "../domain/index.js";
import { MATCH_RANK, matchRank } from "./match-rank.js";
import type {
  SearchOrganizationQueryInput,
  SearchOrganizationQueryPortFactory,
} from "./search-organization.query.port.js";

const RESULTS_PER_TYPE = 5;

const TYPE_ORDER: SearchResultType[] = ["event", "song", "playlist", "folder", "file"];

type RankedResult = { rank: number; result: SearchResult };

type Search = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: SearchOrganizationQueryInput,
) => Promise<RankedResult[]>;

const distanceFromNow = sql`abs(extract(epoch from start_date - now()))`;

const searchEventsByTitle = (db: KyselyDB, scope: OrganizationScope, query: string) =>
  db
    .selectFrom((qb) =>
      qb
        .selectFrom("calendar_event")
        .select(["id", "title", "start_date", "end_date", "all_day"])
        .select((eb) => matchRank(eb.ref("title"), query).as("rank"))
        .where("organization_id", "=", scope.organizationId)
        .as("ranked"),
    )
    .selectAll()
    .where("rank", "is not", null)
    .$narrowType<{ rank: NotNull }>()
    .orderBy("rank")
    .orderBy(distanceFromNow)
    .limit(RESULTS_PER_TYPE)
    .execute();

const searchEventsByDate = (
  db: KyselyDB,
  scope: OrganizationScope,
  { from, to }: SearchDateRange,
) =>
  db
    .selectFrom("calendar_event")
    .select(["id", "title", "start_date", "end_date", "all_day"])
    .select((eb) => eb.lit(MATCH_RANK.exact).as("rank"))
    .where("organization_id", "=", scope.organizationId)
    .where("start_date", "<", to)
    .where((eb) => eb.or([eb("end_date", ">", from), eb("start_date", ">=", from)]))
    .orderBy(distanceFromNow)
    .limit(RESULTS_PER_TYPE)
    .execute();

// Limited separately, so a busy month cannot hide an event named after it.
const searchEvents: Search = async (db, scope, { query, dateRange }) => {
  const [byDate, byTitle] = await Promise.all([
    dateRange ? searchEventsByDate(db, scope, dateRange) : [],
    searchEventsByTitle(db, scope, query),
  ]);
  const dateIds = new Set(byDate.map((row) => row.id));

  return [...byDate, ...byTitle.filter((row) => !dateIds.has(row.id))].map((row) => ({
    rank: row.rank,
    result: {
      type: "event",
      id: row.id,
      title: row.title,
      startDate: row.start_date,
      endDate: row.end_date,
      allDay: row.all_day ?? false,
    },
  }));
};

const searchSongs: Search = async (db, scope, { query }) => {
  const rows = await db
    .selectFrom((qb) =>
      qb
        .selectFrom("song")
        .select(["id", "title", "artist"])
        .select((eb) =>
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
        )
        .where("organization_id", "=", scope.organizationId)
        .as("ranked"),
    )
    .selectAll()
    .where("rank", "is not", null)
    .$narrowType<{ rank: NotNull }>()
    .orderBy(["rank", "title"])
    .limit(RESULTS_PER_TYPE)
    .execute();

  return rows.map(({ rank, id, title, artist }) => ({
    rank,
    result: { type: "song", id, title, artist },
  }));
};

const searchPlaylists: Search = async (db, scope, { query }) => {
  const rows = await db
    .selectFrom((qb) =>
      qb
        .selectFrom("playlist")
        .select(["id", "title"])
        .select((eb) => matchRank(eb.ref("title"), query).as("rank"))
        .where("organization_id", "=", scope.organizationId)
        .as("ranked"),
    )
    .selectAll()
    .where("rank", "is not", null)
    .$narrowType<{ rank: NotNull }>()
    .orderBy(["rank", "title"])
    .limit(RESULTS_PER_TYPE)
    .execute();

  return rows.map(({ rank, id, title }) => ({ rank, result: { type: "playlist", id, title } }));
};

const searchFolders: Search = async (db, scope, { query }) => {
  const rows = await withFolderPath(db, scope)
    .selectFrom((qb) =>
      qb
        .selectFrom("folder")
        .leftJoin("folder_path as parent", "parent.id", "folder.parent_folder_id")
        .select([
          "folder.id",
          "folder.name",
          "folder.managed",
          "folder.parent_folder_id",
          "parent.path",
          "parent.root_managed",
        ])
        .select((eb) => matchRank(eb.ref("folder.name"), query).as("rank"))
        .where("folder.organization_id", "=", scope.organizationId)
        .as("ranked"),
    )
    .selectAll()
    .where("rank", "is not", null)
    .$narrowType<{ rank: NotNull }>()
    .orderBy(["rank", "name"])
    .limit(RESULTS_PER_TYPE)
    .execute();

  return rows.map((row) => ({
    rank: row.rank,
    result: {
      type: "folder",
      id: row.id,
      name: row.name,
      managed: row.managed,
      parentFolderId: row.parent_folder_id,
      path: row.path ?? [],
      rootManaged: row.root_managed ?? false,
    },
  }));
};

const searchFiles: Search = async (db, scope, { query }) => {
  const rows = await withFolderPath(db, scope)
    .selectFrom((qb) =>
      qb
        .selectFrom("file")
        .leftJoin("folder_file", "folder_file.file_id", "file.id")
        .leftJoin("folder_path", "folder_path.id", "folder_file.folder_id")
        .select([
          "file.id",
          "file.filename",
          "file.kind",
          "folder_file.folder_id",
          "folder_path.path",
          "folder_path.root_managed",
        ])
        .select((eb) => matchRank(eb.ref("file.filename"), query).as("rank"))
        .where("file.organization_id", "=", scope.organizationId)
        .where("file.status", "=", "uploaded")
        .as("ranked"),
    )
    .selectAll()
    .where("rank", "is not", null)
    .$narrowType<{ rank: NotNull }>()
    .orderBy(["rank", "filename", "path"])
    .limit(RESULTS_PER_TYPE)
    .execute();

  return rows.map((row) => ({
    rank: row.rank,
    result: {
      type: "file",
      id: row.id,
      filename: row.filename,
      kind: toFileKind(row.kind),
      folderId: row.folder_id,
      path: row.path ?? [],
      rootManaged: row.root_managed ?? false,
    },
  }));
};

const SEARCH_BY_TYPE: Record<SearchResultType, Search> = {
  event: searchEvents,
  song: searchSongs,
  playlist: searchPlaylists,
  folder: searchFolders,
  file: searchFiles,
};

export const searchOrganizationQueryFactory: SearchOrganizationQueryPortFactory =
  () => async (db, scope, input) => {
    const types = TYPE_ORDER.filter((type) => input.types.includes(type));
    const ranked = await Promise.all(types.map((type) => SEARCH_BY_TYPE[type](db, scope, input)));

    return ranked
      .flat()
      .sort((a, b) => a.rank - b.rank)
      .map(({ result }) => result);
  };
