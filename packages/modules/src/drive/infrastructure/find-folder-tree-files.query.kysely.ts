import { sql } from "kysely";
import type { FindFolderTreeFilesQueryPortFactory } from "./find-folder-tree-files.query.port.js";
import { toFileRecord, type FileRow } from "./map-file.js";

export const findFolderTreeFilesQueryFactory: FindFolderTreeFilesQueryPortFactory =
  () => async (db, scope, input) => {
    if (input.folderIds.length === 0) return [];

    // "/" would read as a subfolder inside the zip, so it is swapped out of folder names.
    const result = await sql<FileRow & { folder_path: string }>`
      WITH RECURSIVE tree AS (
        SELECT id, replace(name, '/', '-') AS path
        FROM folder
        WHERE id IN (${sql.join(input.folderIds)}) AND organization_id = ${scope.organizationId}
        UNION ALL
        SELECT f.id, t.path || '/' || replace(f.name, '/', '-')
        FROM folder f
        INNER JOIN tree t ON f.parent_folder_id = t.id
      )
      SELECT file.*, u.name AS uploaded_by_name, tree.path AS folder_path
      FROM tree
      INNER JOIN file ON file.folder_id = tree.id AND file.organization_id = ${scope.organizationId}
      LEFT JOIN "user" u ON u.id = file.uploaded_by
      ORDER BY tree.path, file.filename
    `.execute(db);

    return result.rows.map((row) => ({ folderPath: row.folder_path, file: toFileRecord(row) }));
  };
