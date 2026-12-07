import { render, screen, within } from "@/lib/test-utils";
import userEvent from "@testing-library/user-event";
import dayjs from "dayjs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children?: React.ReactNode }) => <a href="#">{children}</a>,
}));

import { EventDetail } from "./event-detail";
import type { CalendarEvent } from "./types";

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: "1",
    title: "Standup",
    startDate: dayjs().hour(9).minute(0).second(0).millisecond(0).toDate(),
    endDate: dayjs().hour(9).minute(30).second(0).millisecond(0).toDate(),
    color: "blue",
    type: null,
    organization: { id: "org-1", name: "Acme Inc", slug: "acme-inc" },
    place: null,
    createdBy: "user-1",
    createdByName: "Mr Me",
    createdAt: new Date(),
    ...overrides,
  };
}

const noop = <div />;

describe("EventDetail", () => {
  it("renders the event title and description", async () => {
    const event = makeEvent({ description: "Daily sync" });
    render(
      <EventDetail
        event={event}
        description={event.description ?? ""}
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        attachments={noop}
      />,
    );

    expect(screen.getByRole("heading", { name: "Standup" })).toBeInTheDocument();
    expect(await screen.findByText("Daily sync")).toBeInTheDocument();
  });

  it("renders the place with an Open in Maps link when set", () => {
    const event = makeEvent({
      place: {
        name: "Le Duplex",
        address: "42 rue de la République, 69002 Lyon, France",
        lat: 45.764,
        lng: 4.8357,
      },
    });
    render(
      <EventDetail
        event={event}
        description=""
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        attachments={noop}
      />,
    );

    expect(screen.getAllByText(/Le Duplex/)[0]).toBeInTheDocument();
    const link = screen.getAllByRole("link", { name: "Open in Maps" })[0];
    expect(link).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=45.764,4.8357",
    );
  });

  it("calls onShare when the share button is clicked", async () => {
    const user = userEvent.setup();
    const onShare = vi.fn();
    render(
      <EventDetail
        event={makeEvent()}
        description=""
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={onShare}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        attachments={noop}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Share" }));
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it("calls onEdit when Update is chosen from the actions menu", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(
      <EventDetail
        event={makeEvent()}
        description=""
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={vi.fn()}
        onEdit={onEdit}
        onDelete={vi.fn()}
        attachments={noop}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Event actions" }));
    await user.click(await screen.findByText("Update"));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("calls onDelete after confirming Delete from the actions menu", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <EventDetail
        event={makeEvent()}
        description=""
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={vi.fn()}
        onEdit={vi.fn()}
        onDelete={onDelete}
        attachments={noop}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Event actions" }));
    await user.click(await screen.findByText("Delete"));
    const confirmDialog = await screen.findByRole("alertdialog");
    await user.click(within(confirmDialog).getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledExactlyOnceWith({ deleteFiles: false });
  });

  it("deletes the files stored in the event only when asked to", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <EventDetail
        event={makeEvent()}
        description=""
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={vi.fn()}
        onEdit={vi.fn()}
        onDelete={onDelete}
        storedFileCount={3}
        attachments={noop}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Event actions" }));
    await user.click(await screen.findByText("Delete"));
    const confirmDialog = await screen.findByRole("alertdialog");
    expect(
      within(confirmDialog).getByText("Unchecked, they move to the Drive root."),
    ).toBeInTheDocument();
    await user.click(within(confirmDialog).getByText("Also delete the 3 files stored here"));
    await user.click(within(confirmDialog).getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledExactlyOnceWith({ deleteFiles: true });
  });

  it("shows the event type as the category badge", () => {
    render(
      <EventDetail
        event={makeEvent({ type: "concert" })}
        description=""
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        attachments={noop}
      />,
    );

    expect(screen.getAllByText("Concert")[0]).toBeInTheDocument();
  });

  it("renders the attachments slot", () => {
    render(
      <EventDetail
        event={makeEvent()}
        description=""
        onDescriptionChange={vi.fn()}
        onDescriptionBlur={vi.fn()}
        onShare={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        attachments={<div data-testid="slot">files here</div>}
      />,
    );

    expect(screen.getByTestId("slot")).toBeInTheDocument();
  });
});
