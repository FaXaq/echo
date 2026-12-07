import { useLingui } from "@lingui/react/macro";
import { toast } from "@/components/ui/toast";
import { formatUploadDestination, useUploadFile } from "./use-upload-file";
import { evaluateOsFileDrop, resolveDropTargetFolderId } from "@/lib/drive-drop";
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
  folderId,
  organizationName,
  path,
  selectedFiles,
  selectedFolderCount,
  clearSelection,
}: {
  organizationId: string;
  folderId: string | null;
  organizationName: string;
  path: Folder[];
  selectedFiles: OrganizationFile[];
  selectedFolderCount: number;
  clearSelection: () => void;
}) {
  const { t } = useLingui();
  const uploadMutation = useUploadFile();

  const downloadDisabledReason =
    selectedFolderCount > 0
      ? t`Only a selection of files can be downloaded together`
      : !isWithinBulkDownloadLimit(selectedFiles)
        ? t`Selections are limited to ${DRIVE_BULK_DOWNLOAD_MAX_FILES} files`
        : null;

  const uploadFile = (file: File, targetFolder: { id: string; name: string } | null = null) => {
    const destinationLabel = formatUploadDestination([
      t`Drive`,
      ...path.map((folder) => folder.name),
      targetFolder?.name,
    ]);
    const targetFolderId = resolveDropTargetFolderId({
      hoveredFolderId: targetFolder?.id ?? null,
      currentFolderId: folderId,
    });
    uploadMutation.mutate({ organizationId, folderId: targetFolderId, file, destinationLabel });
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

  const handleBulkDownload = () => {
    if (downloadDisabledReason) return;

    downloadOrganizationFilesZip({
      organizationId,
      ids: selectedFiles.map((file) => file.id),
      filename: buildDriveZipFilename({
        folderName: path.at(-1)?.name ?? null,
        organizationName,
        date: new Date(),
      }),
    });
    clearSelection();
  };

  return {
    downloadDisabledReason,
    uploadFile,
    handleOsDrop,
    handleDownloadFile,
    handleBulkDownload,
  };
}
