import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { useCreateRequest } from "@/hooks/use-create-request";
import { SuspendedPlaylistList } from "@/components/features/playlist/suspended-playlist-list";

export const Route = createFileRoute("/projects/$projectSlug/playlists/")({
  validateSearch: z.object({ create: z.boolean().optional().catch(undefined) }),
  component: OrganizationPlaylistsPage,
});

function OrganizationPlaylistsPage() {
  const { organizationId } = Route.useRouteContext();
  const { projectSlug } = Route.useParams();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const createRequest = useCreateRequest(search.create === true);

  return (
    <SuspendedPlaylistList
      key={createRequest}
      startCreating={createRequest > 0}
      organizationId={organizationId}
      projectSlug={projectSlug}
      onPlaylistCreated={(playlist) =>
        navigate({
          to: "/projects/$projectSlug/playlists/$playlistId",
          params: { projectSlug, playlistId: playlist.id },
        })
      }
    />
  );
}
