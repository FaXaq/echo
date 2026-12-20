import { useLingui } from "@lingui/react/macro";
import type { Folder, OrganizationFile } from "@/services/resources/drive";
import { FolderNameDialog } from "./folder-name-dialog";

export function DriveExplorerDialogs({
  creatingFolder,
  onCreatingFolderChange,
  onCreateFolder,
  renamingFolder,
  onRenamingFolderChange,
  onRenameFolder,
  renamingFile,
  onRenamingFileChange,
  onRenameFile,
}: {
  creatingFolder: boolean;
  onCreatingFolderChange: (open: boolean) => void;
  onCreateFolder: (name: string) => void;
  renamingFolder: Folder | null;
  onRenamingFolderChange: (open: boolean) => void;
  onRenameFolder: (name: string) => void;
  renamingFile: OrganizationFile | null;
  onRenamingFileChange: (open: boolean) => void;
  onRenameFile: (filename: string) => void;
}) {
  const { t } = useLingui();

  return (
    <>
      <FolderNameDialog
        open={creatingFolder}
        onOpenChange={onCreatingFolderChange}
        title={t`New folder`}
        onConfirm={onCreateFolder}
      />

      <FolderNameDialog
        open={renamingFolder !== null}
        onOpenChange={onRenamingFolderChange}
        title={t`Rename folder`}
        initialName={renamingFolder?.name}
        onConfirm={onRenameFolder}
      />

      <FolderNameDialog
        open={renamingFile !== null}
        onOpenChange={onRenamingFileChange}
        title={t`Rename file`}
        initialName={renamingFile?.filename}
        onConfirm={onRenameFile}
      />
    </>
  );
}
