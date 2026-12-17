import { sql } from "kysely";
import { folderPathCte } from "./common.js";
import type { ListFoldersOfFilesQueryPortFactory } from "./list-folders-of-files.query.port.js";

export const listFoldersOfFilesQueryFactory: ListFoldersOfFilesQueryPortFactory =
  () => async (db, scope, input) => {
    const { rows } = await sql<{ id: string; path: string[]; root_managed: boolean }>`
      WITH RECURSIVE ${folderPathCte(scope)}
      SELECT id, path, root_managed
      FROM folder_path
      WHERE id IN (SELECT folder_id FROM folder_file WHERE file_id = ANY(${input.ids}))
      ORDER BY path
    `.execute(db);

    return rows.map((row) => ({ id: row.id, path: row.path, rootManaged: row.root_managed }));
  };
