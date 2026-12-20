import { useLingui } from "@lingui/react/macro";
import { SuspendedFolderAttachments } from "@/components/features/drive/suspended-folder-attachments";
import { formatUploadDestination } from "@/components/features/drive/use-upload-file";
import type { CalendarEvent } from "@/services/resources/calendar";

export function SuspendedEventAttachments({
  event,
  organizationId,
}: {
  event: Pick<CalendarEvent, "title" | "folderId">;
  organizationId: string;
}) {
  const { t } = useLingui();

  return (
    <SuspendedFolderAttachments
      folderId={event.folderId}
      organizationId={organizationId}
      destinationLabel={formatUploadDestination([t`Calendar`, event.title])}
      contextLabel={event.title}
      removeLabel={t`Remove from event`}
    />
  );
}
