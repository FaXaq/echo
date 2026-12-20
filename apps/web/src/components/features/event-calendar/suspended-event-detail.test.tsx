import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { render, screen } from "@/lib/test-utils";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children?: React.ReactNode }) => <a href="#">{children}</a>,
  useParams: () => ({ projectSlug: "acme-inc" }),
}));

import { SuspendedEventDetail } from "./suspended-event-detail";
import * as calendarResource from "@/services/resources/calendar";
import * as driveResource from "@/services/resources/drive";
import * as playlistResource from "@/services/resources/playlist";
import * as expenseResource from "@/services/resources/expense";

function makeEvent(): calendarResource.CalendarEvent {
  return {
    id: "event-1",
    folderId: "folder-1",
    title: "Standup",
    description: null,
    startDate: "2026-08-03T09:00:00",
    endDate: "2026-08-03T09:30:00",
    allDay: false,
    color: "blue",
    type: null,
    organization: { id: "org-1", name: "Acme Inc", slug: "acme-inc" },
    createdAt: "2026-08-02T09:00:00",
    createdBy: "user-1",
    createdByName: "Mr Me",
    updatedBy: null,
    place: null,
  } as calendarResource.CalendarEvent;
}

function renderWithClient(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <SuspendedEventDetail
        eventId="event-1"
        organizationId="org-1"
        pathname="/calendar/event-1"
        onBack={vi.fn()}
        projectSlug="acme-inc"
      />
    </QueryClientProvider>,
  );
}

describe("SuspendedEventDetail", () => {
  it("renders the event once loaded", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(
      calendarResource.getEventQueryOptions({ eventId: "event-1", organizationId: "org-1" })
        .queryKey,
      makeEvent(),
    );
    client.setQueryData(
      driveResource.getFolderFilesQueryOptions({ folderId: "folder-1", organizationId: "org-1" })
        .queryKey,
      [],
    );
    client.setQueryData(
      playlistResource.getEventPlaylistsQueryOptions({
        eventId: "event-1",
        organizationId: "org-1",
      }).queryKey,
      [],
    );
    client.setQueryData(
      expenseResource.getExpensesQueryOptions({ organizationId: "org-1", eventId: "event-1" })
        .queryKey,
      [],
    );
    client.setQueryData(
      expenseResource.getLedgerSettingsQueryOptions({ organizationId: "org-1" }).queryKey,
      { currency: "EUR", locked: false },
    );

    renderWithClient(client);

    expect(await screen.findByRole("heading", { name: "Standup" })).toBeInTheDocument();
  });

  it("shows a not-found screen (not a generic error) when the event lookup 404s", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(
      calendarResource.getEventQueryOptions({ eventId: "event-1", organizationId: "org-1" })
        .queryKey,
      undefined,
    );
    vi.spyOn(calendarResource, "getEventQueryOptions").mockReturnValue({
      queryKey: ["calendar", "getEventById", "event-1"],
      queryFn: async () => {
        throw new TRPCClientError("Not found", {
          result: { error: { data: { code: "NOT_FOUND" } } },
        } as never);
      },
    } as never);

    renderWithClient(client);

    expect(await screen.findByText("Event not found")).toBeInTheDocument();
  });
});
