import { useQueryClient } from "@tanstack/react-query";
import { useLingui } from "@lingui/react/macro";
import type { UploadDestination } from "@/components/features/drive/folder-upload-context";
import { formatUploadDestination } from "@/components/features/drive/use-upload-file";
import { getSongQueryOptions } from "@/services/resources/song";

export function useSongUploadDestination(opts: { songId: string; organizationId: string }) {
  const { t } = useLingui();
  const queryClient = useQueryClient();
  return async (): Promise<UploadDestination> => {
    const { folderId, title } = await queryClient.ensureQueryData(getSongQueryOptions(opts));
    return {
      folderId,
      organizationId: opts.organizationId,
      destinationLabel: formatUploadDestination([t`Songs`, title]),
    };
  };
}
