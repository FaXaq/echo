import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { usePostHog } from "posthog-js/react";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useCreateRequest } from "@/hooks/use-create-request";
import { EventCalendar, calendarViewSchema } from "@/ui/event-calendar";
import type { CalendarEvent as ViewEvent, CalendarView } from "@/ui/event-calendar";
import {
  getEventsQueryOptions,
  useCreateEventMutation,
  useUpdateEventMutation,
  useDeleteEventMutation,
} from "@/services/resources/calendar";
import { toViewEvent, fromViewEvent } from "@/lib/calendar-events";
import { formatCalendarDate, parseCalendarDate } from "@/lib/calendar-date";

export const Route = createFileRoute("/projects/$projectSlug/calendar/")({
  validateSearch: z.object({
    view: calendarViewSchema.optional().catch(undefined),
    date: z.string().optional().catch(undefined),
    create: z.boolean().optional().catch(undefined),
  }),
  component: OrganizationCalendarPage,
});

function OrganizationCalendarPage() {
  const { organizationId } = Route.useRouteContext();
  const { projectSlug } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const posthog = usePostHog();
  const createRequest = useCreateRequest(search.create === true);
  const { data: events = [] } = useQuery(getEventsQueryOptions({ organizationId }));

  const createEventMutation = useCreateEventMutation();
  const updateEventMutation = useUpdateEventMutation();
  const deleteEventMutation = useDeleteEventMutation({ organizationId });

  const view = search.view ?? "month";
  const date = search.date ? (parseCalendarDate(search.date) ?? new Date()) : new Date();

  const handleEventCreate = async (event: ViewEvent) => {
    const created = await createEventMutation.mutateAsync(fromViewEvent(event));
    posthog.capture("calendar_event_created");
    navigate({
      to: "/projects/$projectSlug/calendar/$eventId",
      params: { projectSlug: created.organization.slug, eventId: created.id },
    });
  };

  const handleEventUpdate = async (event: ViewEvent) => {
    await updateEventMutation.mutateAsync({ id: event.id, ...fromViewEvent(event) });
    posthog.capture("calendar_event_updated");
  };

  const handleEventDelete = async (id: string) => {
    await deleteEventMutation.mutateAsync({ id });
    posthog.capture("calendar_event_deleted");
  };

  const handleEventClick = (event: ViewEvent) => {
    navigate({
      to: "/projects/$projectSlug/calendar/$eventId",
      params: { projectSlug, eventId: event.id },
    });
  };

  const handleViewChange = (nextView: CalendarView) => {
    navigate({
      from: Route.fullPath,
      search: (prev) => ({ ...prev, view: nextView }),
      replace: true,
    });
  };

  const handleDateChange = (nextDate: Date) => {
    navigate({
      from: Route.fullPath,
      search: (prev) => ({ ...prev, date: formatCalendarDate(nextDate) }),
      replace: true,
    });
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col p-6">
      <EventCalendar
        key={createRequest}
        events={events.map(toViewEvent)}
        view={view}
        onViewChange={handleViewChange}
        date={date}
        onDateChange={handleDateChange}
        onEventClick={handleEventClick}
        onEventCreate={handleEventCreate}
        onEventUpdate={handleEventUpdate}
        onEventDelete={handleEventDelete}
        defaultOrganizationId={organizationId}
        startCreating={createRequest > 0}
        className="flex-1"
      />
    </div>
  );
}
