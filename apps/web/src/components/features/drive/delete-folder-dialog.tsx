import { useEffect, useState } from "react";
import { Plural, useLingui } from "@lingui/react/macro";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Folder, OrganizationFile } from "@/services/resources/drive";
import { SuspendedFileFolders } from "./delete-files-dialog";
import { SuspendedFolderDeletionSummary } from "./suspended-folder-deletion-summary";

export type DeletingItems = { folders: Folder[]; files: OrganizationFile[] };

export function DeleteFolderDialog({
  items: requestedItems,
  organizationId,
  onOpenChange,
  onConfirm,
}: {
  items: DeletingItems;
  organizationId: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (items: DeletingItems) => void;
}) {
  const { t } = useLingui();
  const [items, setItems] = useState(requestedItems);
  const [foldersReady, setFoldersReady] = useState(false);
  const [filesReady, setFilesReady] = useState(false);
  useEffect(() => {
    if (requestedItems.folders.length > 0) setItems(requestedItems);
  }, [requestedItems]);

  const { folders, files } = items;
  const count = folders.length + files.length;

  return (
    <ConfirmDialog
      open={requestedItems.folders.length > 0}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={
        files.length > 0 ? (
          <Plural value={count} one="Delete # item?" other="Delete # items?" />
        ) : folders.length === 1 ? (
          t`Delete ${folders[0].name}?`
        ) : (
          <Plural value={folders.length} one="Delete # folder?" other="Delete # folders?" />
        )
      }
      description={
        files.length > 0 ? (
          t`This permanently deletes the selected folders and files. This action cannot be undone.`
        ) : (
          <Plural
            value={folders.length}
            one="This permanently deletes the folder. This action cannot be undone."
            other="This permanently deletes the folders. This action cannot be undone."
          />
        )
      }
      confirmLabel={t`Delete`}
      confirmDisabled={!foldersReady || (files.length > 0 && !filesReady)}
      onConfirm={() => onConfirm(items)}
    >
      {folders.length > 0 && (
        <SuspendedFolderDeletionSummary
          key={folders.map((folder) => folder.id).join()}
          folderIds={folders.map((folder) => folder.id)}
          alsoDeletedFiles={files}
          organizationId={organizationId}
          onReadyChange={setFoldersReady}
        />
      )}
      {files.length > 0 && (
        <SuspendedFileFolders
          key={files.map((file) => file.id).join()}
          files={files}
          organizationId={organizationId}
          onReadyChange={setFilesReady}
        />
      )}
    </ConfirmDialog>
  );
}
