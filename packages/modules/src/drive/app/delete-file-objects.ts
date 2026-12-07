import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { DeletedFile } from "../infrastructure/index.js";
import { fileObjectKeys } from "../domain/index.js";

export type PurgeFailure = { fileId: string; error: unknown };

/* Storage cleanup for rows already deleted; a failure leaves an orphaned object, never a broken row */
export async function deleteFileObjects(
  deps: { s3Storage: S3StoragePort },
  files: DeletedFile[],
): Promise<PurgeFailure[]> {
  const settled = await Promise.allSettled(
    files.map((file) =>
      Promise.all(fileObjectKeys(file).map((key) => deps.s3Storage.deleteObject(key))),
    ),
  );
  return settled.flatMap((outcome, index) =>
    outcome.status === "rejected" ? [{ fileId: files[index]!.id, error: outcome.reason }] : [],
  );
}
