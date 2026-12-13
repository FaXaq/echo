import { sql } from "kysely";
import type { SearchDriveQueryPortFactory } from "./search-drive.query.port.js";
import { folderPathCte } from "./common.js";
import { toFileRecord, type FileRow } from "./map-file.js";
import { toFolderRecord, type FolderRow } from "./map-folder.js";

const SEARCH_RESULT_LIMIT = 10;

type PathColumns = { path: string[] | null; root_managed: boolean | null };

const toFolderPath = (row: PathColumns) => ({
  path: row.path ?? [],
  rootManaged: row.root_managed ?? false,
});

export const searchDriveQueryFactory: SearchDriveQueryPortFactory =
  () => async (db, scope, input) => {
    const folderRows = await sql<FolderRow & PathColumns>`
      WITH RECURSIVE ${folderPathCte(scope)}
      SELECT folder.*, parent.path, parent.root_managed
      FROM folder
      LEFT JOIN folder_path parent ON parent.id = folder.parent_folder_id
      WHERE folder.organization_id = ${scope.organizationId}
        AND strpos(lower(folder.name), lower(${input.query})) > 0
      ORDER BY folder.name ASC
      LIMIT ${SEARCH_RESULT_LIMIT}
    `.execute(db);

    const fileRows = await sql<FileRow & PathColumns & { folder_id: string | null }>`
      WITH RECURSIVE ${folderPathCte(scope)}
      SELECT file.*, "user".name AS uploaded_by_name,
        folder_file.folder_id, folder_path.path, folder_path.root_managed
      FROM file
      INNER JOIN "user" ON "user".id = file.uploaded_by
      LEFT JOIN folder_file ON folder_file.file_id = file.id
      LEFT JOIN folder_path ON folder_path.id = folder_file.folder_id
      WHERE file.organization_id = ${scope.organizationId}
        AND file.status = 'uploaded'
        AND strpos(lower(file.filename), lower(${input.query})) > 0
      ORDER BY file.filename ASC, folder_path.path ASC
      LIMIT ${SEARCH_RESULT_LIMIT}
    `.execute(db);

    return {
      folders: folderRows.rows.map((row) => ({ ...toFolderRecord(row), ...toFolderPath(row) })),
      files: fileRows.rows.map((row) => ({
        ...toFileRecord(row),
        ...toFolderPath(row),
        folderId: row.folder_id,
      })),
    };
  };
