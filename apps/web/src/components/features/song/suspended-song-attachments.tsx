import { useQuery } from "@tanstack/react-query";
import { useLingui } from "@lingui/react/macro";
import { SuspendedFolderAttachments } from "@/components/features/drive/suspended-folder-attachments";
import { formatUploadDestination } from "@/components/features/drive/use-upload-file";
import { AUDIO_VERSION_SET_LABELS } from "./audio-version-set-labels";
import { toast } from "@/components/ui/toast";
import {
  getSongAudioVersionsQueryOptions,
  useClearSongAudioVersionMutation,
  useSetSongAudioVersionMutation,
  type Song,
} from "@/services/resources/song";

export function SuspendedSongAttachments({
  song,
  organizationId,
}: {
  song: Pick<Song, "id" | "title" | "folderId">;
  organizationId: string;
}) {
  const { t } = useLingui();
  const songId = song.id;
  // Not suspended: the files are worth showing before (or without) their demo/final badges.
  const { data: versions } = useQuery(getSongAudioVersionsQueryOptions({ songId, organizationId }));
  const setAudioVersionMutation = useSetSongAudioVersionMutation({
    songId,
    organizationId,
    onError: () => toast.add({ type: "error", title: t`Failed to set audio version` }),
  });
  const clearAudioVersionMutation = useClearSongAudioVersionMutation({
    songId,
    organizationId,
    onError: () => toast.add({ type: "error", title: t`Failed to remove role` }),
  });

  return (
    <SuspendedFolderAttachments
      folderId={song.folderId}
      organizationId={organizationId}
      destinationLabel={formatUploadDestination([t`Songs`, song.title])}
      contextLabel={song.title}
      removeLabel={t`Remove from song`}
      getAudioRole={(fileId) =>
        versions && [...versions.demo, ...versions.final].find((version) => version.id === fileId)
      }
      onSetAudioRole={(file, role) => {
        setAudioVersionMutation.mutate(
          { fileId: file.id, role },
          {
            onSuccess: () =>
              toast.add({
                title: t(AUDIO_VERSION_SET_LABELS[role]),
                type: "success",
              }),
          },
        );
      }}
      onClearAudioRole={(file) => {
        clearAudioVersionMutation.mutate(
          { fileId: file.id },
          { onSuccess: () => toast.add({ title: t`Role removed`, type: "success" }) },
        );
      }}
    />
  );
}
