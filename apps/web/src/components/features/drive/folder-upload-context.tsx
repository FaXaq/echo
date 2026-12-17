import { createContext, useContext, type ReactNode } from "react";
import { useMutationState } from "@tanstack/react-query";
import { kindForMimeType, mimeTypeForFile } from "@echo/modules/drive/domain";
import type { PendingAttachment } from "@/components/ui/attachment-list";
import { uploadFileMutationKey, type UploadFileInput } from "@/services/resources/drive";
import { useUploadFile } from "./use-upload-file";

type UploadMutation = ReturnType<typeof useUploadFile>;

export type UploadDestination = Pick<
  UploadFileInput,
  "folderId" | "organizationId" | "destinationLabel"
>;

// Falls back to a local mutation outside FolderUploadProvider (e.g. component
// tests rendered in isolation) rather than requiring every consumer to be wrapped.
const FolderUploadContext = createContext<UploadMutation | null>(null);

export function FolderUploadProvider({ children }: { children: ReactNode }) {
  const mutation = useUploadFile();
  return <FolderUploadContext.Provider value={mutation}>{children}</FolderUploadContext.Provider>;
}

export function useFolderUploadMutation() {
  const localMutation = useUploadFile();
  const sharedMutation = useContext(FolderUploadContext);
  return sharedMutation ?? localMutation;
}

function isUploadFileInput(value: unknown): value is UploadFileInput {
  return typeof value === "object" && value !== null && "file" in value;
}

export function useUploadingFiles(folderId: string) {
  return useMutationState({
    filters: { mutationKey: uploadFileMutationKey, status: "pending" },
    select: (mutation): PendingAttachment | null => {
      const input = mutation.state.variables;
      if (!isUploadFileInput(input) || input.folderId !== folderId) return null;
      return {
        key: mutation.mutationId,
        filename: input.file.name,
        sizeBytes: input.file.size,
        kind: kindForMimeType(mimeTypeForFile(input.file)),
      };
    },
  }).filter((file) => file !== null);
}
