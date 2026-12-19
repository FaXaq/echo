import { Suspense, useRef, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTable } from "@tanstack/react-table";
import { Plural, useLingui } from "@lingui/react/macro";
import { DragDropProvider } from "@dnd-kit/react";
import { ClipboardPaste, FolderPlus, Upload } from "lucide-react";
import {
  AttachmentCarouselDialog,
  type CarouselAttachment,
} from "@/components/ui/attachment-carousel-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FilePreviewDialog } from "@/components/ui/file-preview-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { dataTableFeatures } from "@/components/ui/data-table-features";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { folderDisplayName } from "@/lib/drive-folder-name";
import {
  getFolderContentsQueryOptions,
  useCreateFolderMutation,
  useDeleteFileMutation,
  useDeleteFolderMutation,
  useRenameFileMutation,
  useRenameFolderMutation,
  type DriveSortField,
  type DriveSortOrder,
  type Folder,
  type OrganizationFile,
} from "@/services/resources/drive";
import { selfListOrganizations } from "@/services/resources/organization";
import { useFolderPath } from "@/hooks/use-folder-path";
import { getFileDownloadUrl, getFilesDownloadUrls } from "@/services/resources/drive";
import { useAudioPlayerStore } from "@/stores/audio-player-store";
import { DriveSearchCombobox } from "./drive-search-combobox";
import { SuspendedDriveQuotaBar } from "./suspended-drive-quota-bar";
import { DriveBreadcrumbs } from "./drive-breadcrumbs";
import { DriveExplorerDialogs } from "./drive-explorer-dialogs";
import { FileRow } from "./drive-file-row";
import { FileDetailsDialog } from "./file-details-dialog";
import { AddToFolderDialog } from "./add-to-folder-dialog";
import { DeleteFilesDialog } from "./delete-files-dialog";
import { DeleteFolderDialog, type DeletingItems } from "./delete-folder-dialog";
import { useDriveClipboard } from "./drive-clipboard";
import { useAddFilesToFolder } from "./use-add-files-to-folder";
import { useRemoveFilesFromFolder } from "./use-remove-files-from-folder";
import { FolderRow } from "./drive-folder-row";
import {
  type DriveItemKind,
  type DriveRow,
  isFileDrag,
  isSelectionKey,
  selectionKey,
} from "./drive-item-utils";
import { SelectionActionsMenu } from "./drive-selection-actions-menu";
import type { SelectionActions } from "./drive-selection-action-items";
import { useDriveTableColumns } from "./drive-table-columns";
import { useDriveFileTransfer } from "./use-drive-file-transfer";
import { useDrivePendingDeletes } from "./use-drive-pending-deletes";
import { useDriveSelection } from "./use-drive-selection";

function DriveExplorerContent({
  organizationId,
  projectSlug,
  folderId,
  sort,
  order,
  onSortChange,
}: {
  organizationId: string;
  projectSlug: string;
  folderId: string | null;
  sort: DriveSortField;
  order: DriveSortOrder;
  onSortChange: (field: DriveSortField) => void;
}) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data } = useSuspenseQuery(
    getFolderContentsQueryOptions({ folderId, organizationId, sort, order }),
  );
  const { data: organizations } = useSuspenseQuery(selfListOrganizations());
  const withDisplayName = (folder: Folder) => ({ ...folder, name: folderDisplayName(t, folder) });
  const path = useFolderPath({ folderId, organizationId }).map(withDisplayName);
  const organizationName = organizations.find((org) => org.id === organizationId)?.name ?? "";

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [renamingFolder, setRenamingFolder] = useState<Folder | null>(null);
  const [deletingItems, setDeletingItems] = useState<DeletingItems>({ folders: [], files: [] });
  const [renamingFile, setRenamingFile] = useState<OrganizationFile | null>(null);
  const [deletingFiles, setDeletingFiles] = useState<OrganizationFile[]>([]);
  const [addingFiles, setAddingFiles] = useState<OrganizationFile[]>([]);
  const [detailsFile, setDetailsFile] = useState<OrganizationFile | null>(null);
  const [carouselFiles, setCarouselFiles] = useState<CarouselAttachment[]>([]);
  const [carouselIndex, setCarouselIndex] = useState<number | null>(null);
  const [documentPreview, setDocumentPreview] = useState<{
    file: OrganizationFile;
    downloadUrl: string;
  } | null>(null);
  const [documentPreviewFailed, setDocumentPreviewFailed] = useState(false);
  const [isTableDragActive, setIsTableDragActive] = useState(false);
  const tableDragDepthRef = useRef(0);

  const { pendingDeleteIds, scheduleDelete, clearPendingDelete } = useDrivePendingDeletes();
  const requestPlay = useAudioPlayerStore((s) => s.requestPlay);

  const createFolderMutation = useCreateFolderMutation();
  const renameFolderMutation = useRenameFolderMutation();
  const deleteFolderMutation = useDeleteFolderMutation();
  const deleteFileMutation = useDeleteFileMutation();
  const renameFileMutation = useRenameFileMutation();
  const addFilesToFolder = useAddFilesToFolder({ organizationId });
  const removeFilesFromFolder = useRemoveFilesFromFolder({ organizationId });
  const clipboard = useDriveClipboard();
  const copiedFileIds = clipboard.organizationId === organizationId ? clipboard.fileIds : [];

  const visibleFolders = data.folders
    .filter((folder) => !pendingDeleteIds.has(folder.id))
    .map(withDisplayName);
  const visibleFiles = data.files.filter((file) => !pendingDeleteIds.has(file.id));
  const isEmpty = visibleFolders.length === 0 && visibleFiles.length === 0;

  const openGalleryPreview = (fileId: string) => {
    const galleryFiles = visibleFiles.filter(
      (file) => file.kind === "image" || file.kind === "video",
    );
    const index = galleryFiles.findIndex((file) => file.id === fileId);
    if (index === -1) return;

    setCarouselFiles(
      galleryFiles.map((file) => ({ id: file.id, filename: file.filename, kind: file.kind })),
    );
    setCarouselIndex(index);

    void getFilesDownloadUrls({
      ids: galleryFiles.map((file) => file.id),
      organizationId,
    }).then((urls) => {
      const urlsById = new Map(urls.map((entry) => [entry.id, entry]));
      setCarouselFiles((current) =>
        current.map((file) => ({
          ...file,
          downloadUrl: urlsById.get(file.id)?.downloadUrl,
          previewUrl: urlsById.get(file.id)?.previewUrl,
        })),
      );
    });
  };

  const openDocumentPreview = async (file: OrganizationFile) => {
    const { downloadUrl } = await getFileDownloadUrl({ id: file.id, organizationId });
    setDocumentPreviewFailed(false);
    setDocumentPreview({ file, downloadUrl });
  };

  const rows: { kind: DriveItemKind; id: string }[] = [
    ...visibleFolders.map((folder) => ({ kind: "folder" as const, id: folder.id })),
    ...visibleFiles.map((file) => ({ kind: "file" as const, id: file.id })),
  ];

  const tableRows: DriveRow[] = [
    ...visibleFolders.map((folder) => ({ kind: "folder" as const, data: folder })),
    ...visibleFiles.map((file) => ({ kind: "file" as const, data: file })),
  ];

  const {
    selectedKeys,
    setSelectedKeys,
    toggleSelection,
    replaceSelection,
    clearSelection,
    handleDragStart,
    handleDragEnd,
  } = useDriveSelection({ organizationId, folderId, rows, visibleFolders, visibleFiles });

  const columns = useDriveTableColumns({ sort, order, onSortChange });

  const rowSelection = Object.fromEntries(Array.from(selectedKeys, (key) => [key, true] as const));

  const table = useTable({
    features: dataTableFeatures,
    data: tableRows,
    columns,
    manualSorting: true,
    manualPagination: true,
    enableRowSelection: true,
    getRowId: (row) => selectionKey(row.kind, row.data.id),
    state: { rowSelection },
    onRowSelectionChange: (updater) => {
      setSelectedKeys((prev) => {
        const prevRowSelection = Object.fromEntries(
          Array.from(prev, (key) => [key, true] as const),
        );
        const next = typeof updater === "function" ? updater(prevRowSelection) : updater;
        return new Set(Object.keys(next).filter(isSelectionKey));
      });
    },
  });

  const selectedFiles = visibleFiles.filter((file) =>
    selectedKeys.has(selectionKey("file", file.id)),
  );
  const selectedFolders = visibleFolders.filter((folder) =>
    selectedKeys.has(selectionKey("folder", folder.id)),
  );
  const selectedFolderCount = selectedFolders.length;

  const {
    downloadDisabledReason,
    uploadFile,
    handleOsDrop,
    handleDownloadFile,
    handleDownloadFolder,
    handleBulkDownload,
  } = useDriveFileTransfer({
    organizationId,
    folderId,
    organizationName,
    path,
    selectedFiles,
    selectedFolders,
    clearSelection,
  });

  const currentFolder = path.at(-1);
  const copyFiles = (files: OrganizationFile[]) => {
    clipboard.copy(
      organizationId,
      files.map((file) => file.id),
    );
    toast.add({
      title: <Plural value={files.length} one="File copied" other="# files copied" />,
      description: t`Open a folder to paste.`,
      type: "success",
    });
  };
  const pasteInto = (folder: Folder) => void addFilesToFolder(copiedFileIds, folder);

  const selectionActions: SelectionActions = {
    downloadDisabledReason,
    onDownload: handleBulkDownload,
    filesOnlyReason: selectedFolderCount > 0 ? t`Select only files to do this` : null,
    onCopy: () => copyFiles(selectedFiles),
    onAddToFolder: () => setAddingFiles(selectedFiles),
    onRemoveFromFolder: currentFolder
      ? () => {
          void removeFilesFromFolder(
            selectedFiles.map((file) => file.id),
            currentFolder.id,
          );
          clearSelection();
        }
      : undefined,
    deleteDisabledReason: selectedFolders.some((folder) => folder.managed)
      ? t`Managed folders can't be deleted from the Drive`
      : null,
    onDelete: () =>
      selectedFolderCount > 0
        ? setDeletingItems({ folders: selectedFolders, files: selectedFiles })
        : setDeletingFiles(selectedFiles),
    onClear: clearSelection,
  };

  const navigateToFolder = (id: string | null) => {
    if (id === null) {
      navigate({ to: "/projects/$projectSlug/drive", params: { projectSlug } });
    } else {
      navigate({
        to: "/projects/$projectSlug/drive/$folderId",
        params: { projectSlug, folderId: id },
      });
    }
  };

  return (
    <div className="flex flex-1 flex-col min-h-0 gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col w-full">
          <DriveBreadcrumbs projectSlug={projectSlug} path={path} />
          <div className="flex items-center justify-between gap-2 w-full">
            <DriveSearchCombobox
              organizationId={organizationId}
              onSelectFolder={(folder) => navigateToFolder(folder.id)}
              onSelectFile={(file) => navigateToFolder(file.folderId)}
            />
            <div className="flex gap-2 items-center">
              {!currentFolder?.managed && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCreatingFolder(true)}
                >
                  <FolderPlus />
                  <span className="hidden md:inline">{t`New Folder`}</span>
                </Button>
              )}
              <Button type="button" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload />
                <span className="hidden md:inline">{t`Upload`}</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="sr-only"
                aria-label={t`Upload files`}
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? []);
                  files.forEach((file) => uploadFile(file));
                  event.target.value = "";
                }}
              />
              {currentFolder && copiedFileIds.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => pasteInto(currentFolder)}
                >
                  <ClipboardPaste />
                  <Plural value={copiedFileIds.length} one="Paste # file" other="Paste # files" />
                </Button>
              )}
              {selectedKeys.size > 0 && <SelectionActionsMenu actions={selectionActions} />}
            </div>
          </div>
        </div>
      </div>

      <DragDropProvider onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <Table
          containerClassName={cn(
            "min-h-0 border rounded border-border bg-card transition-colors",
            isTableDragActive && "border-dashed border-primary bg-primary/5",
          )}
          className="m-0"
          onDragEnter={(event) => {
            if (!isFileDrag(event)) return;
            event.preventDefault();
            tableDragDepthRef.current += 1;
            setIsTableDragActive(true);
          }}
          onDragOver={(event) => {
            if (!isFileDrag(event)) return;
            event.preventDefault();
          }}
          onDragLeave={(event) => {
            if (!isFileDrag(event)) return;
            tableDragDepthRef.current -= 1;
            if (tableDragDepthRef.current <= 0) {
              tableDragDepthRef.current = 0;
              setIsTableDragActive(false);
            }
          }}
          onDrop={(event) => {
            if (!isFileDrag(event)) return;
            event.preventDefault();
            tableDragDepthRef.current = 0;
            setIsTableDragActive(false);
            handleOsDrop(event.dataTransfer, null);
          }}
        >
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) =>
                  header.id === "select" ? (
                    <TableHead key={header.id} onClick={() => table.toggleAllRowsSelected()}>
                      <Checkbox
                        checked={table.getIsAllRowsSelected()}
                        indeterminate={
                          table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected()
                        }
                        aria-label={t`Select all`}
                        className="pointer-events-none"
                      />
                    </TableHead>
                  ) : (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                    </TableHead>
                  ),
                )}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => {
              const original = row.original;
              return original.kind === "folder" ? (
                <FolderRow
                  key={row.id}
                  folder={original.data}
                  selected={row.getIsSelected()}
                  selectionCount={selectedKeys.size}
                  onNavigate={() => navigateToFolder(original.data.id)}
                  onToggleSelect={(event) =>
                    toggleSelection("folder", original.data.id, { shiftKey: event.shiftKey })
                  }
                  onContextMenuTrigger={() => {
                    if (!selectedKeys.has(selectionKey("folder", original.data.id))) {
                      replaceSelection("folder", original.data.id);
                    }
                  }}
                  onRename={() => setRenamingFolder(original.data)}
                  onDelete={() => setDeletingItems({ folders: [original.data], files: [] })}
                  onDownload={() => handleDownloadFolder(original.data)}
                  onPaste={copiedFileIds.length > 0 ? () => pasteInto(original.data) : undefined}
                  selectionActions={selectionActions}
                  onOsFilesDropped={(dataTransfer) => handleOsDrop(dataTransfer, original.data)}
                />
              ) : (
                <FileRow
                  key={row.id}
                  file={original.data}
                  selected={row.getIsSelected()}
                  selectionCount={selectedKeys.size}
                  onToggleSelect={(event) =>
                    toggleSelection("file", original.data.id, { shiftKey: event.shiftKey })
                  }
                  onContextMenuTrigger={() => {
                    if (!selectedKeys.has(selectionKey("file", original.data.id))) {
                      replaceSelection("file", original.data.id);
                    }
                  }}
                  onRename={() => setRenamingFile(original.data)}
                  onCopy={() => copyFiles([original.data])}
                  onAddToFolder={() => setAddingFiles([original.data])}
                  onRemoveFromFolder={
                    currentFolder
                      ? () => void removeFilesFromFolder([original.data.id], currentFolder.id)
                      : undefined
                  }
                  onShowDetails={() => setDetailsFile(original.data)}
                  onDelete={() => setDeletingFiles([original.data])}
                  onDownload={() => handleDownloadFile(original.data)}
                  onPlay={async () => {
                    const { downloadUrl } = await getFileDownloadUrl({
                      id: original.data.id,
                      organizationId,
                    });
                    requestPlay({
                      id: original.data.id,
                      filename: original.data.filename,
                      downloadUrl,
                      contextLabel: currentFolder?.name,
                    });
                  }}
                  onOpen={() =>
                    original.data.kind === "document"
                      ? openDocumentPreview(original.data)
                      : openGalleryPreview(original.data.id)
                  }
                  selectionActions={selectionActions}
                />
              );
            })}
            {isEmpty && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  {folderId === null ? t`No files yet` : t`This folder is empty`}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </DragDropProvider>

      <div className="flex items-center justify-between gap-6">
        <p className="text-xs text-muted-foreground">
          <Plural
            value={visibleFolders.length + visibleFiles.length}
            one="# item"
            other="# items"
          />
          {selectedKeys.size > 0 && (
            <>
              {" · "}
              <Plural value={selectedKeys.size} one="# item selected" other="# items selected" />
            </>
          )}
        </p>
        <SuspendedDriveQuotaBar organizationId={organizationId} />
      </div>

      <DriveExplorerDialogs
        creatingFolder={creatingFolder}
        onCreatingFolderChange={setCreatingFolder}
        onCreateFolder={(name) =>
          createFolderMutation.mutate({ organizationId, parentFolderId: folderId, name })
        }
        renamingFolder={renamingFolder}
        onRenamingFolderChange={(open) => !open && setRenamingFolder(null)}
        onRenameFolder={(name) => {
          if (renamingFolder)
            renameFolderMutation.mutate(
              { id: renamingFolder.id, organizationId, name },
              { onError: () => toast.add({ title: t`Couldn't rename folder`, type: "error" }) },
            );
        }}
        renamingFile={renamingFile}
        onRenamingFileChange={(open) => !open && setRenamingFile(null)}
        onRenameFile={(filename) => {
          if (renamingFile)
            renameFileMutation.mutate(
              { id: renamingFile.id, organizationId, filename },
              { onError: () => toast.add({ title: t`Couldn't rename file`, type: "error" }) },
            );
        }}
      />

      <FileDetailsDialog
        file={detailsFile}
        organizationId={organizationId}
        onOpenChange={(open) => !open && setDetailsFile(null)}
      />

      <DeleteFolderDialog
        items={deletingItems}
        organizationId={organizationId}
        onOpenChange={(open) => !open && setDeletingItems({ folders: [], files: [] })}
        onConfirm={({ folders, files }) => {
          const items = [
            ...folders.map((folder) => ({
              kind: "folder" as const,
              id: folder.id,
              name: folder.name,
            })),
            ...files.map((file) => ({ kind: "file" as const, id: file.id, name: file.filename })),
          ];
          setSelectedKeys((prev) => {
            const next = new Set(prev);
            items.forEach((item) => next.delete(selectionKey(item.kind, item.id)));
            return next;
          });
          scheduleDelete(
            items.map((item) => item.id),
            files.length > 0 ? (
              <Plural value={items.length} one="Item deleted" other="# items deleted" />
            ) : (
              <Plural value={items.length} one="Folder deleted" other="# folders deleted" />
            ),
            () =>
              items.forEach((item) =>
                (item.kind === "folder" ? deleteFolderMutation : deleteFileMutation).mutate(
                  { id: item.id, organizationId },
                  {
                    onError: () => {
                      clearPendingDelete([item.id]);
                      toast.add({ title: t`Couldn't delete ${item.name}`, type: "error" });
                    },
                  },
                ),
              ),
          );
        }}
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
        onAdded={clearSelection}
      />

      <AttachmentCarouselDialog
        files={carouselFiles}
        openIndex={carouselIndex}
        onOpenChange={(open) => !open && setCarouselIndex(null)}
      />

      <FilePreviewDialog
        file={
          documentPreview && {
            filename: documentPreview.file.filename,
            mimeType: documentPreview.file.mimeType,
            downloadUrl: documentPreview.downloadUrl,
          }
        }
        failed={documentPreviewFailed}
        onOpenChange={(open) => !open && setDocumentPreview(null)}
        onError={() => setDocumentPreviewFailed(true)}
        onDownload={() => documentPreview && handleDownloadFile(documentPreview.file)}
      />
    </div>
  );
}

function DriveExplorerError() {
  const { t } = useLingui();
  return <p className="text-sm text-destructive">{t`Couldn't load Drive`}</p>;
}

function DriveExplorerSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export interface DriveExplorerProps {
  organizationId: string;
  projectSlug: string;
  folderId: string | null;
  sort: DriveSortField;
  order: DriveSortOrder;
  onSortChange: (field: DriveSortField) => void;
}

export function DriveExplorer({
  organizationId,
  projectSlug,
  folderId,
  sort,
  order,
  onSortChange,
}: DriveExplorerProps) {
  return (
    <ErrorBoundary FallbackComponent={DriveExplorerError}>
      <Suspense fallback={<DriveExplorerSkeleton />}>
        <DriveExplorerContent
          organizationId={organizationId}
          projectSlug={projectSlug}
          folderId={folderId}
          sort={sort}
          order={order}
          onSortChange={onSortChange}
        />
      </Suspense>
    </ErrorBoundary>
  );
}
