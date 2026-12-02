import type { KyselyDB } from "@echo/db";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import { createSystemOrganizationScope } from "@echo/modules/shared/domain";
import type {
  DeleteFileByIdCommandPort,
  FindStalePendingFilesQueryPort,
} from "../infrastructure/index.js";
import { fileObjectKeys } from "../domain/index.js";
import type { FileRecord } from "../domain/index.js";

// Uploads abandoned without cancelUpload (closed tab, crash) leave a pending row counting
// against the quota plus their derived JPEGs. Multipart parts can't be aborted here (the
// uploadId isn't stored): the bucket's AbortIncompleteMultipartUpload lifecycle rule frees them.
export async function cleanupPendingUploads(
  deps: {
    db: KyselyDB;
    s3Storage: S3StoragePort;
    findStalePendingFilesQuery: FindStalePendingFilesQueryPort;
    deleteFileByIdCommand: DeleteFileByIdCommandPort;
    onSkip?: (file: FileRecord, error: unknown) => void;
    onProgress?: (done: number, total: number) => void;
  },
  input: { createdBefore: Date },
) {
  const files = await deps.findStalePendingFilesQuery(deps.db, input);

  let deleted = 0;
  let skipped = 0;

  deps.onProgress?.(0, files.length);
  for (const [index, file] of files.entries()) {
    try {
      // Objects first: if S3 fails, the row stays and the next run retries.
      await Promise.all(fileObjectKeys(file).map((key) => deps.s3Storage.deleteObject(key)));
      await deps.deleteFileByIdCommand(
        deps.db,
        createSystemOrganizationScope(file.organizationId),
        { id: file.id },
      );
      deleted++;
    } catch (error) {
      skipped++;
      deps.onSkip?.(file, error);
    }
    deps.onProgress?.(index + 1, files.length);
  }

  return { processed: files.length, deleted, skipped };
}
