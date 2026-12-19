import { useQueryClient } from "@tanstack/react-query";
import { useLingui } from "@lingui/react/macro";
import { formatUploadDestination } from "@/components/features/drive/use-upload-file";
import { getEventQueryOptions } from "@/services/resources/calendar";

export function useEventUploadDestination(opts: { eventId: string; organizationId: string }) {
  const { t } = useLingui();
  const queryClient = useQueryClient();
  return async () => {
    const { folderId, title } = await queryClient.ensureQueryData(getEventQueryOptions(opts));
    return {
      folderId,
      organizationId: opts.organizationId,
      destinationLabel: formatUploadDestination([t`Calendar`, title]),
    };
  };
}
