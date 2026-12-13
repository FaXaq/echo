import type { S3StoragePort } from "@echo/adapters/s3-storage";
import { fileObjectKeys, type DeletedFile } from "../domain/index.js";

export type DeleteFileObjectsFailure = { fileId: string; error: unknown };

// Call after the rows are gone: an object left behind is harmless, a row without its object isn't.
export async function deleteFileObjects(
  s3Storage: S3StoragePort,
  files: DeletedFile[],
): Promise<DeleteFileObjectsFailure[]> {
  const results = await Promise.allSettled(
    files.map((file) =>
      Promise.all(fileObjectKeys(file).map((key) => s3Storage.deleteObject(key))),
    ),
  );

  return results.flatMap((result, index) =>
    result.status === "rejected" ? [{ fileId: files[index]!.id, error: result.reason }] : [],
  );
}
