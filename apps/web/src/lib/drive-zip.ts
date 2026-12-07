import { DRIVE_BULK_DOWNLOAD_MAX_FILES } from "@echo/modules/drive/domain";

export function isWithinBulkDownloadLimit(files: unknown[]) {
  return files.length > 0 && files.length <= DRIVE_BULK_DOWNLOAD_MAX_FILES;
}

export function buildDriveZipFilename({
  folderName,
  organizationName,
  date,
}: {
  folderName: string | null;
  organizationName: string;
  date: Date;
}) {
  const isoDate = date.toISOString().slice(0, 10);
  const base = folderName ?? `${organizationName}-drive`;
  return `${base}-${isoDate}.zip`;
}
