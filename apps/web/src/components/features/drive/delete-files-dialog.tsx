import { Suspense, useEffect, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plural, Trans, useLingui } from "@lingui/react/macro";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { folderDisplayPath } from "@/lib/drive-folder-name";
import { getFoldersOfFilesQueryOptions, useDeleteFileMutation } from "@/services/resources/drive";
import { NameList } from "./name-list";

interface FileFoldersProps {
  files: { id: string; filename: string }[];
  organizationId: string;
  onReadyChange: (ready: boolean) => void;
}

function FileFoldersContent({ files, organizationId, onReadyChange }: FileFoldersProps) {
  const { t } = useLingui();
  const { data: folders } = useSuspenseQuery({
    ...getFoldersOfFilesQueryOptions({ ids: files.map((file) => file.id), organizationId }),
    gcTime: 0,
  });

  useEffect(() => {
    onReadyChange(true);
    return () => onReadyChange(false);
  }, [onReadyChange]);

  return (
    <NameList
      title={
        <Plural
          value={files.length}
          one="It will disappear from:"
          other="They will disappear from:"
        />
      }
      items={folders.map((folder) => [folder.id, folderDisplayPath(t, folder).join(" / ")])}
    />
  );
}

function FileFoldersError() {
  return (
    <p role="alert" className="m-0 text-sm text-destructive">
      <Trans>Couldn't check which folders use this. Close and try again.</Trans>
    </p>
  );
}

export function SuspendedFileFolders(props: FileFoldersProps) {
  return (
    <ErrorBoundary FallbackComponent={FileFoldersError}>
      <Suspense fallback={<Skeleton className="h-10 w-full" />}>
        <FileFoldersContent {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}

export function DeleteFilesDialog({
  files: requestedFiles,
  organizationId,
  onOpenChange,
  onDeleted,
}: {
  files: { id: string; filename: string }[];
  organizationId: string;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const { t } = useLingui();
  const deleteMutation = useDeleteFileMutation();
  const open = requestedFiles.length > 0;

  // Keeps the content in place while the dialog plays its close animation.
  const [files, setFiles] = useState(requestedFiles);
  useEffect(() => {
    if (requestedFiles.length > 0) setFiles(requestedFiles);
  }, [requestedFiles]);

  const [isReady, setIsReady] = useState(false);

  const deleteAll = async () => {
    const results = await Promise.allSettled(
      files.map((file) => deleteMutation.mutateAsync({ id: file.id, organizationId })),
    );
    const failedNames = results.flatMap((result, index) =>
      result.status === "rejected" ? [files[index].filename] : [],
    );

    if (failedNames.length === 0) {
      toast.add({
        title: <Plural value={files.length} one="File deleted" other="# files deleted" />,
        type: "success",
      });
    } else {
      toast.add({
        title:
          files.length === 1
            ? t`Couldn't delete file`
            : t`${files.length - failedNames.length} of ${files.length} deleted — failed: ${failedNames.join(", ")}`,
        type: "error",
      });
    }
    onDeleted?.();
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={
        files.length === 1 ? (
          t`Delete ${files[0].filename}?`
        ) : (
          <Plural value={files.length} one="Delete # file?" other="Delete # files?" />
        )
      }
      description={
        <Plural
          value={files.length}
          one="This permanently deletes the file. This action cannot be undone."
          other="This permanently deletes the files. This action cannot be undone."
        />
      }
      confirmLabel={t`Delete`}
      confirmDisabled={!isReady}
      onConfirm={deleteAll}
    >
      {files.length > 0 && (
        <SuspendedFileFolders
          key={files.map((file) => file.id).join()}
          files={files}
          organizationId={organizationId}
          onReadyChange={setIsReady}
        />
      )}
    </ConfirmDialog>
  );
}
