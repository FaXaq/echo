import type { DB, KyselyDB } from "@echo/db";
import { sql, type ExpressionBuilder, type QueryCreator } from "kysely";
import type { OrganizationScope } from "@echo/modules/shared/domain";

export const makeSelectFileByIdQuery = (db: KyselyDB) => (scope: OrganizationScope, id: string) => {
  return db
    .selectFrom("file")
    .selectAll("file")
    .leftJoin("user", "user.id", "file.uploaded_by")
    .select("user.name as uploaded_by_name")
    .where("file.id", "=", id)
    .where("file.organization_id", "=", scope.organizationId)
    .executeTakeFirst();
};

export const makeSelectFilesByIdsQuery =
  (db: KyselyDB) => (scope: OrganizationScope, ids: string[]) => {
    return db
      .selectFrom("file")
      .selectAll("file")
      .leftJoin("user", "user.id", "file.uploaded_by")
      .select("user.name as uploaded_by_name")
      .where("file.id", "in", ids)
      .where("file.organization_id", "=", scope.organizationId)
      .execute();
  };

export const makeSelectFolderByIdQuery =
  (db: KyselyDB) => (scope: OrganizationScope, id: string) => {
    return db
      .selectFrom("folder")
      .selectAll()
      .where("id", "=", id)
      .where("organization_id", "=", scope.organizationId)
      .executeTakeFirst();
  };

export const makeSelectFolderByParentAndNameQuery =
  (db: KyselyDB) => (scope: OrganizationScope, parentFolderId: string | null, name: string) => {
    let query = db
      .selectFrom("folder")
      .selectAll()
      .where("organization_id", "=", scope.organizationId)
      .where(sql`lower(name)`, "=", name.toLowerCase());

    query =
      parentFolderId === null
        ? query.where("parent_folder_id", "is", null)
        : query.where("parent_folder_id", "=", parentFolderId);

    return query.executeTakeFirst();
  };

export const selectFolderAndDescendantIds = async (
  db: KyselyDB,
  scope: OrganizationScope,
  rootIds: string[],
): Promise<string[]> => {
  if (rootIds.length === 0) return [];

  const rows = await db
    .withRecursive("descendants(id)", (qb) =>
      qb
        .selectFrom("folder")
        .select("folder.id")
        .where("folder.id", "in", rootIds)
        .where("folder.organization_id", "=", scope.organizationId)
        .union((eb) =>
          eb
            .selectFrom("folder as f")
            .innerJoin("descendants as d", "f.parent_folder_id", "d.id")
            .select("f.id"),
        ),
    )
    .selectFrom("descendants")
    .select("descendants.id")
    .execute();

  return rows.map((row) => row.id);
};

export const isInNoFolder = (eb: ExpressionBuilder<DB, "file">) =>
  eb.not(
    eb.exists(
      eb
        .selectFrom("folder_file")
        .select("folder_file.folder_id")
        .whereRef("folder_file.file_id", "=", "file.id"),
    ),
  );

export const isOnlyInFolders = (eb: ExpressionBuilder<DB, "file">, folderIds: string[]) =>
  eb.not(
    eb.exists(
      eb
        .selectFrom("folder_file")
        .select("folder_file.folder_id")
        .whereRef("folder_file.file_id", "=", "file.id")
        .where("folder_file.folder_id", "not in", folderIds),
    ),
  );

// Every folder's ancestor path (root-first, including itself), to be used as a CTE.
export const folderPathCte = (scope: OrganizationScope) => sql`
  folder_path AS (
    SELECT id, ARRAY[name] AS path, managed AS root_managed
    FROM folder
    WHERE organization_id = ${scope.organizationId} AND parent_folder_id IS NULL
    UNION ALL
    SELECT f.id, fp.path || f.name, fp.root_managed
    FROM folder f
    INNER JOIN folder_path fp ON f.parent_folder_id = fp.id
  )
`;

type FolderPath = { id: string; path: string[]; root_managed: boolean };

// Same as folderPathCte, for queries written with the query builder.
export const withFolderPath = (
  db: KyselyDB,
  scope: OrganizationScope,
): QueryCreator<DB & { folder_path: FolderPath }> =>
  db.withRecursive("folder_path(id, path, root_managed)", (qb) =>
    qb
      .selectFrom("folder")
      .select(["id", sql<string[]>`array[name]`.as("path"), "managed as root_managed"])
      .where("organization_id", "=", scope.organizationId)
      .where("parent_folder_id", "is", null)
      .unionAll((eb) =>
        eb
          .selectFrom("folder as f")
          .innerJoin("folder_path as fp", "f.parent_folder_id", "fp.id")
          .select((eb) => [
            "f.id",
            eb.fn<string[]>("array_append", ["fp.path", "f.name"]).as("path"),
            "fp.root_managed",
          ]),
      ),
  );
