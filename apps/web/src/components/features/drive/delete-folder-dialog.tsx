import { useEffect, useState } from "react";
import { Plural, useLingui } from "@lingui/react/macro";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Folder } from "@/services/resources/drive";
import { SuspendedFolderDeletionSummary } from "./suspended-folder-deletion-summary";

export function DeleteFolderDialog({
  folders: requestedFolders,
  organizationId,
  onOpenChange,
  onConfirm,
}: {
  folders: Folder[];
  organizationId: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (folders: Folder[]) => void;
}) {
  const { t } = useLingui();
  const [folders, setFolders] = useState(requestedFolders);
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    if (requestedFolders.length > 0) setFolders(requestedFolders);
  }, [requestedFolders]);

  return (
    <ConfirmDialog
      open={requestedFolders.length > 0}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={
        folders.length === 1 ? (
          t`Delete ${folders[0].name}?`
        ) : (
          <Plural value={folders.length} one="Delete # folder?" other="Delete # folders?" />
        )
      }
      description={
        <Plural
          value={folders.length}
          one="This permanently deletes the folder. This action cannot be undone."
          other="This permanently deletes the folders. This action cannot be undone."
        />
      }
      confirmLabel={t`Delete`}
      confirmDisabled={!isReady}
      onConfirm={() => onConfirm(folders)}
    >
      {folders.length > 0 && (
        <SuspendedFolderDeletionSummary
          key={folders.map((folder) => folder.id).join()}
          folderIds={folders.map((folder) => folder.id)}
          organizationId={organizationId}
          onReadyChange={setIsReady}
        />
      )}
    </ConfirmDialog>
  );
}
