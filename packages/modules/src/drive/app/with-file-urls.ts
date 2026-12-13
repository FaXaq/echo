import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { FileRecord } from "../domain/index.js";
import { createPreviewUrl, createThumbnailUrl } from "./create-preview-url.js";

export async function withFileUrls(s3Storage: S3StoragePort, file: FileRecord) {
  return {
    ...file,
    downloadUrl: (await s3Storage.createDownloadUrl(file.s3Key)).url,
    previewUrl: await createPreviewUrl(s3Storage, file),
    thumbnailUrl: await createThumbnailUrl(s3Storage, file),
  };
}
