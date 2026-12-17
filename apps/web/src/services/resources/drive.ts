import { queryOptions, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { RouterOutputs } from "@echo/api/router";
import { isRawImage, MAX_THUMBNAIL_BYTES, mimeTypeForFile } from "@echo/modules/drive/domain";
import type { SongFileRole } from "@echo/modules/song/domain";
import { z } from "zod";
import { apiClient } from "@/services/api-client";
import { apiUrl } from "@/lib/api-url";
import {
  createThumbnail,
  downloadFile,
  extractRawPreview,
  getMediaMetadata,
  putParts,
  putWithProgress,
} from "@/lib/file";
import { setUploadDuration, setUploadProgress, startUpload } from "@/lib/upload-progress";
import { initResourceKey } from "./init-resource-key";
import { getStorageQuotaQueryOptions } from "./plan";

export const driveSortFieldSchema = z.enum(["name", "updatedAt", "sizeBytes"]);
export const driveSortOrderSchema = z.enum(["asc", "desc"]);
export type DriveSortField = z.infer<typeof driveSortFieldSchema>;
export type DriveSortOrder = z.infer<typeof driveSortOrderSchema>;

const { key, getResourceKey } = initResourceKey("drive");

export { key };

const { key: songKey } = initResourceKey("song");

// A song's versions come from the files in its folder, so they go stale with the Drive.
function invalidateDrive(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: key }),
    queryClient.invalidateQueries({ queryKey: songKey }),
  ]);
}

export const uploadFileMutationKey = ["drive", "uploadFile"] as const;

export type FolderFile = RouterOutputs["drive"]["listFolderFiles"][number];
export type OrganizationFile = RouterOutputs["drive"]["listOrganizationFiles"][number];
export type RecentFile = RouterOutputs["drive"]["listRecentFiles"][number];
export type Folder = RouterOutputs["drive"]["getFolder"];
export type FolderDeletionPreview = RouterOutputs["drive"]["previewFolderDeletion"];
export type FolderContents = RouterOutputs["drive"]["listFolderContents"];

export function getFolderContentsQueryOptions(opts: {
  folderId: string | null;
  organizationId: string;
  sort: DriveSortField;
  order: DriveSortOrder;
}) {
  return queryOptions({
    queryKey: getResourceKey("listFolderContents", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.listFolderContents.query(
        {
          organizationId: params.organizationId,
          folderId: params.folderId,
          sort: { field: params.sort, order: params.order },
        },
        { signal },
      );
    },
  });
}

export function getFolderQueryOptions(opts: { id: string; organizationId: string }) {
  return queryOptions({
    queryKey: getResourceKey("getFolder", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.getFolder.query(params, { signal });
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function getFolderPathQueryKey(opts: { folderId: string | null; organizationId: string }) {
  return getResourceKey("folderPath", opts);
}

export function useCreateFolderMutation({
  onSuccess,
}: { onSuccess?: (folder: Folder) => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { organizationId: string; parentFolderId: string | null; name: string }) =>
      apiClient.drive.createFolder.mutate(input),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: key });
      onSuccess?.(result);
    },
  });
}

export function useRenameFolderMutation({ onSuccess }: { onSuccess?: () => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; organizationId: string; name: string }) =>
      apiClient.drive.renameFolder.mutate(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      onSuccess?.();
    },
  });
}

export function useMoveFolderMutation({ onSuccess }: { onSuccess?: () => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; organizationId: string; parentFolderId: string | null }) =>
      apiClient.drive.moveFolder.mutate(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      onSuccess?.();
    },
  });
}

export function useDeleteFolderMutation({ onSuccess }: { onSuccess?: () => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; organizationId: string }) =>
      apiClient.drive.deleteFolder.mutate(input),
    onSuccess: async (_result, input) => {
      await Promise.all([
        invalidateDrive(queryClient),
        queryClient.invalidateQueries({
          queryKey: getStorageQuotaQueryOptions({ organizationId: input.organizationId }).queryKey,
        }),
      ]);
      onSuccess?.();
    },
  });
}

export function useAddFilesToFolderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { ids: string[]; folderId: string; organizationId: string }) =>
      apiClient.drive.addFilesToFolder.mutate(input),
    onSuccess: () => invalidateDrive(queryClient),
  });
}

export function useRemoveFilesFromFolderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { ids: string[]; folderId: string; organizationId: string }) =>
      apiClient.drive.removeFilesFromFolder.mutate(input),
    onSuccess: () => invalidateDrive(queryClient),
  });
}

export function useMoveFilesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      ids: string[];
      fromFolderId: string | null;
      toFolderId: string | null;
      organizationId: string;
    }) => apiClient.drive.moveFiles.mutate(input),
    onSuccess: () => invalidateDrive(queryClient),
  });
}

export function getFolderFilesQueryOptions(opts: { folderId: string; organizationId: string }) {
  return queryOptions({
    queryKey: getResourceKey("listFolderFiles", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.listFolderFiles.query(params, { signal });
    },
    // Presigned download URLs are re-signed on every server call and expire
    // after an hour; keeping this fresh for a few minutes avoids re-fetching
    // (and re-decoding) unchanged audio/attachments every time a second
    // observer (e.g. the edit dialog) mounts on the same query key.
    staleTime: 5 * 60 * 1000,
  });
}

export function getFoldersOfFilesQueryOptions(opts: { ids: string[]; organizationId: string }) {
  return queryOptions({
    queryKey: getResourceKey("listFoldersOfFiles", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.listFoldersOfFiles.mutate(params, { signal });
    },
  });
}

export function getFolderDeletionPreviewQueryOptions(opts: {
  ids: string[];
  organizationId: string;
}) {
  return queryOptions({
    queryKey: getResourceKey("previewFolderDeletion", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.previewFolderDeletion.mutate(params, { signal });
    },
  });
}

export function getOrganizationFilesQueryOptions(opts: { organizationId: string }) {
  return queryOptions({
    queryKey: getResourceKey("listOrganizationFiles", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.listOrganizationFiles.query(params, { signal });
    },
  });
}

export function getDriveSearchQueryOptions(opts: { organizationId: string; query: string }) {
  return queryOptions({
    queryKey: getResourceKey("searchDrive", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.searchDrive.query(
        { organizationId: params.organizationId, query: params.query },
        { signal },
      );
    },
  });
}

export interface UploadFileInput {
  folderId: string | null;
  organizationId: string;
  file: File;
  destinationLabel: string;
  songAudio?: { songId: string; role: SongFileRole };
}

// Best effort: the original still uploads without its derived images.
async function putDerivedJpeg(url: string | null, blob: Blob | null) {
  if (!url || !blob) return;
  await fetch(url, {
    method: "PUT",
    body: blob,
    headers: { "Content-Type": "image/jpeg" },
  }).catch(() => undefined);
}

export function useUploadFileMutation({
  onSuccess,
}: {
  onSuccess?: (file: RouterOutputs["drive"]["confirmUpload"], input: UploadFileInput) => void;
} = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: uploadFileMutationKey,
    mutationFn: async (input: UploadFileInput) => {
      const { signal } = startUpload(input.file);
      const metadata = await getMediaMetadata(input.file);
      setUploadDuration(input.file, metadata.durationSeconds);
      const mimeType = mimeTypeForFile(input.file);
      const preview = isRawImage(mimeType) ? await extractRawPreview(input.file) : null;
      const generated = await createThumbnail(input.file, mimeType, preview);
      const thumbnail =
        generated && generated.blob.size <= MAX_THUMBNAIL_BYTES ? generated.blob : null;
      signal.throwIfAborted();

      const { fileId, uploadUrl, multipart, previewUploadUrl, thumbnailUploadUrl } =
        await apiClient.drive.createUpload.mutate({
          folderId: input.folderId,
          organizationId: input.organizationId,
          mimeType,
          sizeBytes: input.file.size,
          ...metadata,
          width: metadata.width ?? generated?.width,
          height: metadata.height ?? generated?.height,
          filename: input.file.name,
          previewSizeBytes: preview?.size,
          thumbnailSizeBytes: thumbnail?.size,
        });

      try {
        signal.throwIfAborted();
        // Derived JPEG URLs expire after 5 minutes, so send them before a long original upload.
        await Promise.all([
          putDerivedJpeg(previewUploadUrl, preview),
          putDerivedJpeg(thumbnailUploadUrl, thumbnail),
        ]);
        signal.throwIfAborted();
        setUploadProgress(input.file, 0);
        const onProgress = (ratio: number) => setUploadProgress(input.file, ratio);
        if (uploadUrl) await putWithProgress(uploadUrl, input.file, mimeType, onProgress, signal);
        const parts = multipart
          ? await putParts(multipart.partUrls, input.file, onProgress, signal)
          : null;
        signal.throwIfAborted();

        const uploaded = await apiClient.drive.confirmUpload.mutate({
          id: fileId,
          multipart: multipart && parts ? { uploadId: multipart.uploadId, parts } : undefined,
          organizationId: input.organizationId,
        });
        signal.throwIfAborted();
        return uploaded;
      } catch (error) {
        // A failed or stopped upload must not leave a pending row counting against the quota.
        await apiClient.drive.cancelUpload
          .mutate({
            id: fileId,
            uploadId: multipart?.uploadId,
            organizationId: input.organizationId,
          })
          .catch(() => undefined);
        throw error;
      }
    },
    onError: (_error, input) =>
      queryClient.invalidateQueries({
        queryKey: getStorageQuotaQueryOptions({ organizationId: input.organizationId }).queryKey,
      }),
    onSuccess: async (result, input) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({
          queryKey: getStorageQuotaQueryOptions({ organizationId: input.organizationId }).queryKey,
        }),
      ]);
      onSuccess?.(result, input);
    },
  });
}

export function useCancelUploadedFilesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (files: { id: string; organizationId: string }[]) =>
      Promise.all(files.map((file) => apiClient.drive.cancelUpload.mutate(file))),
    onSettled: async (_result, _error, files) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        ...files.map((file) =>
          queryClient.invalidateQueries({
            queryKey: getStorageQuotaQueryOptions({ organizationId: file.organizationId }).queryKey,
          }),
        ),
      ]);
    },
  });
}

export function useDeleteFileMutation({ onSuccess }: { onSuccess?: () => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; organizationId: string }) =>
      apiClient.drive.deleteFile.mutate(input),
    onSuccess: async (_result, input) => {
      await Promise.all([
        invalidateDrive(queryClient),
        queryClient.invalidateQueries({
          queryKey: getStorageQuotaQueryOptions({ organizationId: input.organizationId }).queryKey,
        }),
      ]);
      onSuccess?.();
    },
  });
}

export function useRenameFileMutation({ onSuccess }: { onSuccess?: () => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; organizationId: string; filename: string }) =>
      apiClient.drive.renameFile.mutate(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      onSuccess?.();
    },
  });
}

export function getFileDownloadUrl(input: {
  id: string;
  organizationId: string;
  download?: boolean;
}) {
  return apiClient.drive.getFileDownloadUrl.query(input);
}

export async function downloadOrganizationFile(input: { id: string; organizationId: string }) {
  const { downloadUrl } = await getFileDownloadUrl({ ...input, download: true });
  downloadFile(downloadUrl);
}

// Checked first so a failure shows in the app instead of navigating to the API's error response.
export async function downloadOrganizationFilesZip(input: {
  ids: string[];
  folderIds: string[];
  organizationId: string;
  filename: string;
}) {
  const { missingFilenames } = await apiClient.drive.checkFilesZip.mutate({
    ids: input.ids,
    folderIds: input.folderIds,
    organizationId: input.organizationId,
  });
  const params = new URLSearchParams({
    ...input,
    ids: input.ids.join(","),
    folderIds: input.folderIds.join(","),
  });
  downloadFile(`${apiUrl}/api/drive/zip?${params}`);
  return { missingFilenames };
}

export function getFilesDownloadUrls(input: { ids: string[]; organizationId: string }) {
  return apiClient.drive.getFilesDownloadUrls.mutate(input);
}

export function getRecentFilesQueryOptions(opts: { organizationId: string; limit?: number }) {
  return queryOptions({
    queryKey: getResourceKey("listRecentFiles", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.listRecentFiles.query(params, { signal });
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function getRecentMediaQueryOptions(opts: { organizationId: string; limit?: number }) {
  return queryOptions({
    queryKey: getResourceKey("listRecentMedia", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.drive.listRecentMedia.query(params, { signal });
    },
    staleTime: 5 * 60 * 1000,
  });
}
