import type { DB } from "@echo/db";
import type { ExpressionBuilder } from "kysely";
import type { FindFolderTreeFilesQueryPortFactory } from "./find-folder-tree-files.query.port.js";
import { toFileRecord } from "./map-file.js";

// "/" would read as a subfolder inside the zip, so it is swapped out of folder names.
const zipSafeName = (eb: ExpressionBuilder<DB, "folder">) =>
  eb.fn<string>("replace", [eb.ref("folder.name"), eb.val("/"), eb.val("-")]);

export const findFolderTreeFilesQueryFactory: FindFolderTreeFilesQueryPortFactory =
  () => async (db, scope, input) => {
    if (input.folderIds.length === 0) return [];

    const rows = await db
      .withRecursive("tree(id, path)", (qb) =>
        qb
          .selectFrom("folder")
          .select((eb) => ["folder.id", zipSafeName(eb).as("path")])
          .where("folder.id", "in", input.folderIds)
          .where("folder.organization_id", "=", scope.organizationId)
          .unionAll((qb) =>
            qb
              .selectFrom("folder")
              .innerJoin("tree", "tree.id", "folder.parent_folder_id")
              .select((eb) => [
                "folder.id",
                eb(eb(eb.ref("tree.path"), "||", "/"), "||", zipSafeName(eb)).as("path"),
              ]),
          ),
      )
      .selectFrom("tree")
      .innerJoin("folder_file", "folder_file.folder_id", "tree.id")
      .innerJoin("file", "file.id", "folder_file.file_id")
      .leftJoin("user", "user.id", "file.uploaded_by")
      .selectAll("file")
      .select(["user.name as uploaded_by_name", "tree.path as folder_path"])
      .where("file.organization_id", "=", scope.organizationId)
      .orderBy("tree.path")
      .orderBy("file.filename")
      .execute();

    return rows.map(({ folder_path, ...row }) => ({
      folderPath: folder_path,
      file: toFileRecord(row),
    }));
  };
