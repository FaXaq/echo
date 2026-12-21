import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { useCreateRequest } from "@/hooks/use-create-request";
import { SuspendedSongList } from "@/components/features/song/suspended-song-list";

export const Route = createFileRoute("/projects/$projectSlug/songs/")({
  validateSearch: z.object({ create: z.boolean().optional().catch(undefined) }),
  component: OrganizationSongsPage,
});

function OrganizationSongsPage() {
  const { organizationId } = Route.useRouteContext();
  const { projectSlug } = Route.useParams();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const createRequest = useCreateRequest(search.create === true);

  return (
    <SuspendedSongList
      key={createRequest}
      startCreating={createRequest > 0}
      organizationId={organizationId}
      projectSlug={projectSlug}
      onSongCreated={(song) =>
        navigate({
          to: "/projects/$projectSlug/songs/$songId",
          params: { projectSlug, songId: song.id },
        })
      }
    />
  );
}
