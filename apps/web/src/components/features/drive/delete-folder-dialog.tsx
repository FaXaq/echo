import { useEffect, useState } from "react";
import { useLingui } from "@lingui/react/macro";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Folder } from "@/services/resources/drive";
import { SuspendedFolderDeletionSummary } from "./suspended-folder-deletion-summary";

export function DeleteFolderDialog({
  folder: requestedFolder,
  organizationId,
  onOpenChange,
  onConfirm,
}: {
  folder: Folder | null;
  organizationId: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (folder: Folder) => void;
}) {
  const { t } = useLingui();
  const [folder, setFolder] = useState(requestedFolder);
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    if (requestedFolder) setFolder(requestedFolder);
  }, [requestedFolder]);

  return (
    <ConfirmDialog
      open={requestedFolder !== null}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={t`Delete ${folder?.name ?? ""}?`}
      description={t`This permanently deletes the folder. This action cannot be undone.`}
      confirmLabel={t`Delete`}
      confirmDisabled={!isReady}
      onConfirm={() => {
        if (folder) onConfirm(folder);
      }}
    >
      {folder && (
        <SuspendedFolderDeletionSummary
          key={folder.id}
          folderId={folder.id}
          organizationId={organizationId}
          onReadyChange={setIsReady}
        />
      )}
    </ConfirmDialog>
  );
}
