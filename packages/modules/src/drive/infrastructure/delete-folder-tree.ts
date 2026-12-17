import type { KyselyDB } from "@echo/db";
import { conflict } from "@echo/errors";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { DeletedFile } from "../domain/index.js";
import { isOnlyInFolders, selectFolderAndDescendantIds } from "./common.js";

const isForeignKeyViolation = (error: unknown) =>
  error instanceof Error && "code" in error && (error.code === "23503" || error.code === "23001");

/* Deletes a folder, its subfolders and the files that are in no other folder. Must run in a transaction. */
export async function deleteFolderTree(
  trx: KyselyDB,
  scope: OrganizationScope,
  input: { id: string },
): Promise<DeletedFile[] | null> {
  const folderIds = await selectFolderAndDescendantIds(trx, scope, [input.id]);
  if (folderIds.length === 0) return null;

  // Locked before checking their other folders, so that a file being added elsewhere isn't lost.
  const files = await trx
    .selectFrom("file")
    .select("file.id")
    .where("file.id", "in", (eb) =>
      eb.selectFrom("folder_file").select("file_id").where("folder_id", "in", folderIds),
    )
    .forUpdate()
    .execute();

  const deletedFiles =
    files.length === 0
      ? []
      : await trx
          .deleteFrom("file")
          .where(
            "file.id",
            "in",
            files.map((file) => file.id),
          )
          .where((eb) => isOnlyInFolders(eb, folderIds))
          .returning(["file.id", "file.s3_key as s3Key", "file.mime_type as mimeType"])
          .execute();

  try {
    await trx.deleteFrom("folder").where("id", "=", input.id).execute();
  } catch (error) {
    if (isForeignKeyViolation(error)) throw conflict("This folder is still in use");
    throw error;
  }

  return deletedFiles;
}
