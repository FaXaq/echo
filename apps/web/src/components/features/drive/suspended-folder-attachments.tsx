import { Suspense, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Trans, useLingui } from "@lingui/react/macro";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { FolderOpen } from "lucide-react";
import { translateDynamic } from "@/lib/dynamic-messages";
import { getQuotaError } from "@/lib/quota-error";
import { isUploadStopped } from "@/lib/upload-progress";
import {
  AttachmentList,
  type AttachmentFile,
  type AttachmentListProps,
} from "@/ui/attachment-list";
import { buttonVariants } from "@/components/ui/button";
import { FileUpload } from "@/components/ui/file-upload";
import { Skeleton } from "@/components/ui/skeleton";
import {
  downloadOrganizationFile,
  getFolderFilesQueryOptions,
  useRenameFileMutation,
  type FolderFile,
} from "@/services/resources/drive";
import { useAudioPlayerStore } from "@/stores/audio-player-store";
import { AddToFolderDialog } from "./add-to-folder-dialog";
import { DeleteFilesDialog } from "./delete-files-dialog";
import { FileDetailsDialog } from "./file-details-dialog";
import { FolderNameDialog } from "./folder-name-dialog";
import { useFolderUploadMutation, useUploadingFiles } from "./folder-upload-context";
import { useRemoveFilesFromFolder } from "./use-remove-files-from-folder";

export interface SuspendedFolderAttachmentsProps extends Pick<
  AttachmentListProps<AttachmentFile>,
  "onSetAudioRole" | "onClearAudioRole"
> {
  folderId: string;
  organizationId: string;
  destinationLabel: string;
  contextLabel: string;
  removeLabel: string;
  getAudioRole?: (fileId: string) => Pick<AttachmentFile, "role" | "version"> | undefined;
}

function UploadError({ error, projectSlug }: { error: unknown; projectSlug: string }) {
  const { t } = useLingui();
  const quotaError = getQuotaError(error);

  if (isUploadStopped(error)) return null;

  if (quotaError?.limitName === "maxFileSizeBytes") {
    return (
      <p className="text-destructive text-xs">
        <Trans>This file is too large for your plan.</Trans>
      </p>
    );
  }

  if (quotaError) {
    return (
      <p className="text-destructive text-xs">
        <Trans>
          This project has reached its plan limit.{" "}
          <Link to="/projects/$projectSlug/settings" params={{ projectSlug }} className="underline">
            View plan
          </Link>
        </Trans>
      </p>
    );
  }

  return (
    <p className="text-destructive text-xs">
      {translateDynamic(
        t,
        error instanceof Error && error.message ? error.message : "Upload failed",
      )}
    </p>
  );
}

function FolderAttachmentsContent({
  folderId,
  organizationId,
  destinationLabel,
  contextLabel,
  removeLabel,
  getAudioRole,
  onSetAudioRole,
  onClearAudioRole,
}: SuspendedFolderAttachmentsProps) {
  const { t } = useLingui();
  const { projectSlug } = useParams({ from: "/projects/$projectSlug" });
  const { data: files } = useSuspenseQuery(
    getFolderFilesQueryOptions({ folderId, organizationId }),
  );
  const uploadMutation = useFolderUploadMutation();
  const pendingFiles = useUploadingFiles(folderId);
  const renameMutation = useRenameFileMutation();
  const removeFilesFromFolder = useRemoveFilesFromFolder({ organizationId });
  const [renamingFile, setRenamingFile] = useState<FolderFile | null>(null);
  const [detailsFile, setDetailsFile] = useState<FolderFile | null>(null);
  const [addingFiles, setAddingFiles] = useState<FolderFile[]>([]);
  const [deletingFiles, setDeletingFiles] = useState<FolderFile[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const requestPlay = useAudioPlayerStore((s) => s.requestPlay);
  const playingFileId = useAudioPlayerStore((s) =>
    s.status === "playing" ? s.file?.id : undefined,
  );

  const clearSelection = () => setSelectedIds(new Set());
  const removeFiles = (removed: FolderFile[]) =>
    removeFilesFromFolder(
      removed.map((file) => file.id),
      folderId,
    );

  return (
    <div className="flex flex-col gap-3.5">
      {uploadMutation.isError && (
        <UploadError error={uploadMutation.error} projectSlug={projectSlug} />
      )}

      <AttachmentList
        actions={
          <>
            <Link
              to="/projects/$projectSlug/drive/$folderId"
              params={{ projectSlug, folderId }}
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              title={t`Open in Drive`}
            >
              <FolderOpen aria-hidden />
              <span className="sr-only">
                <Trans>Open in Drive</Trans>
              </span>
            </Link>
            <FileUpload
              onFilesSelected={(selected) =>
                selected.forEach((file) =>
                  uploadMutation.mutate({ folderId, organizationId, file, destinationLabel }),
                )
              }
              disabled={uploadMutation.isPending}
              variant="icon"
              loading={pendingFiles.length > 0}
            />
          </>
        }
        files={files.map((file) => {
          const audioRole = getAudioRole?.(file.id);
          return { ...file, role: audioRole?.role, version: audioRole?.version };
        })}
        pendingFiles={pendingFiles}
        selectedIds={selectedIds}
        playingFileId={playingFileId}
        onSelect={(file) => setSelectedIds((prev) => new Set(prev).add(file.id))}
        onUnselect={(file) =>
          setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(file.id);
            return next;
          })
        }
        removeLabel={removeLabel}
        onRemove={(file) => removeFiles([file])}
        onRemoveSelected={(selected) => {
          void removeFiles(selected);
          clearSelection();
        }}
        onDelete={(file) => setDeletingFiles([file])}
        onDeleteSelected={setDeletingFiles}
        onRename={setRenamingFile}
        onAddToFolder={(file) => setAddingFiles([file])}
        onDownload={(file) => downloadOrganizationFile({ id: file.id, organizationId })}
        onShowDetails={setDetailsFile}
        onPlayAudio={(file) =>
          requestPlay({
            id: file.id,
            filename: file.filename,
            downloadUrl: file.downloadUrl,
            contextLabel,
          })
        }
        onSetAudioRole={onSetAudioRole}
        onClearAudioRole={onClearAudioRole}
      />

      <FileDetailsDialog
        file={detailsFile}
        organizationId={organizationId}
        onOpenChange={(open) => !open && setDetailsFile(null)}
      />

      <DeleteFilesDialog
        files={deletingFiles}
        organizationId={organizationId}
        onOpenChange={(open) => !open && setDeletingFiles([])}
        onDeleted={clearSelection}
      />

      <AddToFolderDialog
        files={addingFiles}
        organizationId={organizationId}
        onOpenChange={(open) => !open && setAddingFiles([])}
      />

      <FolderNameDialog
        open={renamingFile !== null}
        onOpenChange={(open) => !open && setRenamingFile(null)}
        title={t`Rename file`}
        initialName={renamingFile?.filename}
        onConfirm={(filename) => {
          if (renamingFile && filename !== renamingFile.filename)
            renameMutation.mutate({ id: renamingFile.id, organizationId, filename });
        }}
      />
    </div>
  );
}

function FolderAttachmentsError() {
  return (
    <p className="text-xs text-destructive">
      <Trans>Couldn't load attachments</Trans>
    </p>
  );
}

function FolderAttachmentsLoader() {
  return (
    <div className="flex flex-col gap-3.5">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function SuspendedFolderAttachments(props: SuspendedFolderAttachmentsProps) {
  return (
    <ErrorBoundary FallbackComponent={FolderAttachmentsError}>
      <Suspense fallback={<FolderAttachmentsLoader />}>
        <FolderAttachmentsContent {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
