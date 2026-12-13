import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLingui } from "@lingui/react/macro";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { getFolderDeletionPreviewQueryOptions, type Folder } from "@/services/resources/drive";
import { FolderDeletionSummary } from "./folder-deletion-summary";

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
  useEffect(() => {
    if (requestedFolder) setFolder(requestedFolder);
  }, [requestedFolder]);

  const {
    data: preview,
    isFetching,
    isError,
  } = useQuery({
    ...getFolderDeletionPreviewQueryOptions({ ids: folder ? [folder.id] : [], organizationId }),
    enabled: requestedFolder !== null && folder !== null,
    staleTime: 0,
  });
  const upToDatePreview = isFetching ? undefined : preview;

  return (
    <ConfirmDialog
      open={requestedFolder !== null}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={t`Delete ${folder?.name ?? ""}?`}
      description={t`This permanently deletes the folder. This action cannot be undone.`}
      confirmLabel={t`Delete`}
      confirmDisabled={!upToDatePreview || isError}
      onConfirm={() => {
        if (folder) onConfirm(folder);
      }}
    >
      <FolderDeletionSummary preview={upToDatePreview} isError={isError} />
    </ConfirmDialog>
  );
}
