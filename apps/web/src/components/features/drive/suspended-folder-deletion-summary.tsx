import { Suspense, useEffect } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plural, Trans } from "@lingui/react/macro";
import { Skeleton } from "@/components/ui/skeleton";
import { getFolderDeletionPreviewQueryOptions } from "@/services/resources/drive";
import { NameList } from "./name-list";

interface FolderDeletionSummaryProps {
  folderIds: string[];
  /** Files deleted alongside the folders, listed with the files the folders take with them. */
  alsoDeletedFiles?: { id: string; filename: string }[];
  organizationId: string;
  onReadyChange: (ready: boolean) => void;
}

function FolderDeletionSummaryContent({
  folderIds,
  alsoDeletedFiles = [],
  organizationId,
  onReadyChange,
}: FolderDeletionSummaryProps) {
  const { data } = useSuspenseQuery({
    ...getFolderDeletionPreviewQueryOptions({ ids: folderIds, organizationId }),
    gcTime: 0,
  });
  const { subfolders, keptFiles } = data;
  const deletedFiles = [...alsoDeletedFiles, ...data.deletedFiles];

  useEffect(() => {
    onReadyChange(true);
    return () => onReadyChange(false);
  }, [onReadyChange]);

  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm">
      <NameList
        title={
          <Plural
            value={subfolders.length}
            one="# subfolder will be deleted:"
            other="# subfolders will be deleted:"
          />
        }
        items={subfolders.map((folder) => [folder.id, folder.name])}
      />
      {deletedFiles.length === 0 && (
        <p className="m-0 font-medium">
          <Trans>No files will be deleted.</Trans>
        </p>
      )}
      <NameList
        title={
          <Plural
            value={deletedFiles.length}
            one="# file will be permanently deleted:"
            other="# files will be permanently deleted:"
          />
        }
        items={deletedFiles.map((file) => [file.id, file.filename])}
      />
      <NameList
        title={
          <Plural
            value={keptFiles.length}
            one="# file will be kept, because it's also in another folder:"
            other="# files will be kept, because they're also in other folders:"
          />
        }
        items={keptFiles.map((file) => [file.id, file.filename])}
      />
    </div>
  );
}

function FolderDeletionSummaryError() {
  return (
    <p role="alert" className="m-0 text-sm text-destructive">
      <Trans>Couldn't check the files in this folder. Close and try again.</Trans>
    </p>
  );
}

export function SuspendedFolderDeletionSummary(props: FolderDeletionSummaryProps) {
  return (
    <ErrorBoundary FallbackComponent={FolderDeletionSummaryError}>
      <Suspense fallback={<Skeleton className="h-10 w-full" />}>
        <FolderDeletionSummaryContent {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
