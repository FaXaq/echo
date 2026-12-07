import { useLingui } from "@lingui/react/macro";
import type { DriveLocation } from "@echo/modules/drive/domain";
import { toast } from "@/components/ui/toast";
import { isTrpcErrorCode } from "@/lib/trpc-user-facing-error";
import { getQuotaError } from "@/lib/quota-error";
import { formatUploadDestination, useUploadFile } from "./use-upload-file";
import { evaluateOsFileDrop } from "@/lib/drive-drop";
import { resolveUploadPlace } from "@/lib/drive-location";
import { DRIVE_BULK_DOWNLOAD_MAX_FILES } from "@echo/modules/drive/domain";
import { buildDriveZipFilename, isWithinBulkDownloadLimit } from "@/lib/drive-zip";
import {
  downloadOrganizationFile,
  downloadOrganizationFilesZip,
  type Folder,
  type OrganizationFile,
} from "@/services/resources/drive";

export function useDriveFileTransfer({
  organizationId,
  location,
  organizationName,
  path,
  selectedFiles,
  selectedFolders,
  clearSelection,
}: {
  organizationId: string;
  location: DriveLocation;
  organizationName: string;
  path: { label: string }[];
  selectedFiles: OrganizationFile[];
  selectedFolders: Folder[];
  clearSelection: () => void;
}) {
  const { t } = useLingui();
  const uploadMutation = useUploadFile();

  const downloadDisabledReason = isWithinBulkDownloadLimit([...selectedFiles, ...selectedFolders])
    ? null
    : t`Selections are limited to ${DRIVE_BULK_DOWNLOAD_MAX_FILES} items`;

  const uploadFile = (file: File, targetFolder: { id: string; name: string } | null = null) => {
    const destinationLabel = formatUploadDestination([
      t`Drive`,
      ...path.map((segment) => segment.label),
      targetFolder?.name,
    ]);
    const place = resolveUploadPlace(location, targetFolder);
    if (!place) return;
    uploadMutation.mutate({ organizationId, place, file, destinationLabel });
  };

  const handleOsDrop = (
    dataTransfer: DataTransfer,
    hoveredFolder: { id: string; name: string } | null,
  ) => {
    const entries = Array.from(dataTransfer.items)
      .map((item) => item.webkitGetAsEntry())
      .filter((entry): entry is FileSystemEntry => entry !== null)
      .map((entry) => ({ isFile: entry.isFile, isDirectory: entry.isDirectory }));

    const evaluation = evaluateOsFileDrop(entries);
    if (!evaluation.accepted) {
      if (evaluation.reason === "contains-directory") {
        toast.add({ title: t`Folders aren't supported yet — drop files only`, type: "error" });
      }
      return;
    }

    Array.from(dataTransfer.files).forEach((file) => uploadFile(file, hoveredFolder));
  };

  const handleDownloadFile = async (file: OrganizationFile) => {
    try {
      await downloadOrganizationFile({ id: file.id, organizationId });
    } catch {
      toast.add({ title: t`Couldn't download file`, type: "error" });
    }
  };

  const downloadZip = async ({
    files,
    folders,
  }: {
    files: OrganizationFile[];
    folders: Folder[];
  }) => {
    try {
      const { missingFilenames } = await downloadOrganizationFilesZip({
        organizationId,
        ids: files.map((file) => file.id),
        folderIds: folders.map((folder) => folder.id),
        filename: buildDriveZipFilename({
          folderName:
            files.length === 0 && folders.length === 1
              ? folders[0].name
              : (path.at(-1)?.label ?? null),
          organizationName,
          date: new Date(),
        }),
      });
      if (missingFilenames.length > 0) {
        toast.add({
          title: t`Skipped ${missingFilenames.length} file(s) that couldn't be downloaded: ${missingFilenames.join(", ")}`,
          type: "error",
        });
      }
      return true;
    } catch (error) {
      const quota = getQuotaError(error);
      toast.add({
        title: quota
          ? t`Downloads are limited to ${quota.limit} files at once`
          : isTrpcErrorCode(error, "NOT_FOUND")
            ? t`There is nothing to download in this selection`
            : t`Couldn't download the selected files`,
        type: "error",
      });
      return false;
    }
  };

  const handleDownloadFolder = (folder: Folder) => downloadZip({ files: [], folders: [folder] });

  const handleBulkDownload = async () => {
    if (downloadDisabledReason) return;
    if (await downloadZip({ files: selectedFiles, folders: selectedFolders })) clearSelection();
  };

  return {
    downloadDisabledReason,
    uploadFile,
    handleOsDrop,
    handleDownloadFile,
    handleDownloadFolder,
    handleBulkDownload,
  };
}
