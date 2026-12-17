import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SuspendedSongDetail } from "@/components/features/song/suspended-song-detail";
import { useSongUploadDestination } from "@/components/features/song/use-song-upload-destination";
import { FolderDropZone } from "@/components/features/drive/folder-drop-zone";
import { FolderUploadProvider } from "@/components/features/drive/folder-upload-context";

export const Route = createFileRoute("/projects/$projectSlug/songs/$songId")({
  staticData: { title: "Song details", breadcrumb: "Song details" },
  component: OrganizationSongDetailPage,
});

function OrganizationSongDetailPage() {
  const { projectSlug, songId } = Route.useParams();
  const { organizationId } = Route.useRouteContext();
  const pathname = Route.useMatch({ select: (match) => match.pathname });
  const navigate = useNavigate();
  const getDestination = useSongUploadDestination({ songId, organizationId });

  const goBack = () => navigate({ to: "/projects/$projectSlug/songs", params: { projectSlug } });

  return (
    <FolderUploadProvider>
      <FolderDropZone getDestination={getDestination}>
        <SuspendedSongDetail
          key={songId}
          songId={songId}
          organizationId={organizationId}
          pathname={pathname}
          onBack={goBack}
        />
      </FolderDropZone>
    </FolderUploadProvider>
  );
}
