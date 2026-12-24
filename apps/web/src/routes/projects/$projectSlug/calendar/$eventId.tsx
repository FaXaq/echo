import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SuspendedEventDetail } from "@/components/features/event-calendar/suspended-event-detail";
import { useEventUploadDestination } from "@/components/features/event-calendar/use-event-upload-destination";
import { FolderDropZone } from "@/components/features/drive/folder-drop-zone";
import { FolderUploadProvider } from "@/components/features/drive/folder-upload-context";

export const Route = createFileRoute("/projects/$projectSlug/calendar/$eventId")({
  staticData: { title: "Event details", breadcrumb: "Event details" },
  component: OrganizationEventDetailPage,
});

function OrganizationEventDetailPage() {
  const { projectSlug, eventId } = Route.useParams();
  const { organizationId } = Route.useRouteContext();
  const pathname = Route.useMatch({ select: (match) => match.pathname });
  const navigate = useNavigate();
  const getDestination = useEventUploadDestination({ eventId, organizationId });

  const goBack = () =>
    navigate({
      to: "/projects/$projectSlug/calendar",
      params: { projectSlug },
    });

  return (
    <FolderUploadProvider>
      <FolderDropZone getDestination={getDestination}>
        <SuspendedEventDetail
          key={eventId}
          eventId={eventId}
          projectSlug={projectSlug}
          organizationId={organizationId}
          pathname={pathname}
          onBack={goBack}
        />
      </FolderDropZone>
    </FolderUploadProvider>
  );
}
