import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getFolderDeletionPreviewQueryOptions } from "@/services/resources/drive";
import { FolderDeletionSummary } from "./folder-deletion-summary";

/* What deleting the owner of a folder does to its files. The owner can't be deleted before that is known. */
export function OwnedFolderDeletion({
  folderId,
  organizationId,
  onReadyChange,
}: {
  folderId: string;
  organizationId: string;
  onReadyChange: (ready: boolean) => void;
}) {
  const {
    data: preview,
    isFetching,
    isError,
  } = useQuery({
    ...getFolderDeletionPreviewQueryOptions({ ids: [folderId], organizationId }),
    staleTime: 0,
  });
  const upToDatePreview = isFetching ? undefined : preview;
  const isReady = upToDatePreview !== undefined && !isError;

  useEffect(() => {
    onReadyChange(isReady);
    return () => onReadyChange(false);
  }, [isReady, onReadyChange]);

  return <FolderDeletionSummary preview={upToDatePreview} isError={isError} />;
}
