import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { render, screen, waitFor } from "@/lib/test-utils";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const listFilePlaces = vi.fn();
const removeFiles = vi.fn();
const toastAdd = vi.fn();

vi.mock("@/services/api-client", () => ({
  apiClient: {
    drive: {
      listFilePlaces: { query: (input: unknown) => listFilePlaces(input) },
      removeFiles: { mutate: (input: unknown) => removeFiles(input) },
    },
  },
}));
vi.mock("@/components/ui/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/ui/toast")>()),
  toast: { add: (options: unknown) => toastAdd(options) },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({
    children,
    to,
    params,
  }: {
    children?: React.ReactNode;
    to?: string;
    params?: Record<string, string>;
  }) => (
    <a href="#" data-to={to} data-params={JSON.stringify(params)}>
      {children}
    </a>
  ),
  useParams: () => ({ projectSlug: "acme-inc" }),
}));

import { SuspendedEventAttachments } from "./suspended-event-attachments";
import * as driveResource from "@/services/resources/drive";

function makeFile(name = "demo.mp3") {
  return new File(["content"], name, { type: "audio/mpeg" });
}

let uploadRejection: unknown;

function useFailingUploadMutation() {
  return useMutation({
    mutationFn: async (_input: driveResource.UploadFileInput) => {
      throw uploadRejection;
    },
  });
}

function renderWithFiles(files: driveResource.EventFile[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(
    driveResource.getEventFilesQueryOptions({ eventId: "event-1", organizationId: "org-1" })
      .queryKey,
    files,
  );
  return render(
    <QueryClientProvider client={client}>
      <SuspendedEventAttachments eventId="event-1" organizationId="org-1" />
    </QueryClientProvider>,
  );
}

const eventPlace = { kind: "event", id: "event-1" } as const;

function makeEventFile(overrides: Partial<driveResource.EventFile> = {}): driveResource.EventFile {
  return {
    id: "f1",
    organizationId: "org-1",
    uploadedBy: "user-1",
    uploadedByName: "Jane",
    kind: "audio",
    mimeType: "audio/mpeg",
    sizeBytes: 10,
    durationSeconds: null,
    width: null,
    height: null,
    hasThumbnail: false,
    thumbnailUrl: null,
    filename: "demo.mp3",
    originalFilename: "demo.mp3",
    s3Key: "events/event-1/demo.mp3",
    status: "uploaded",
    home: { kind: "root" },
    createdAt: null,
    updatedAt: null,
    downloadUrl: "https://example.com/demo.mp3",
    previewUrl: null,
    ...overrides,
  };
}

async function chooseDelete(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Actions for demo.mp3" }));
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SuspendedEventAttachments removal", () => {
  it("only unlinks a file that lives elsewhere and says where it stays", async () => {
    listFilePlaces.mockResolvedValue({
      f1: {
        home: { place: { kind: "song", id: "song-1" }, path: ["Songs", "Intro"] },
        links: [{ place: eventPlace, path: ["Events", "2026-08-02 · Gig"] }],
      },
    });
    removeFiles.mockResolvedValue({ removedFileIds: ["f1"], deletedFileIds: [] });
    const user = userEvent.setup();
    renderWithFiles([makeEventFile({ home: { kind: "song", id: "song-1" } })]);

    await chooseDelete(user);

    expect(await screen.findByText("Remove from this event?")).toBeInTheDocument();
    expect(
      screen.getByText("Only the link is removed. The file stays in Songs › Intro."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() =>
      expect(removeFiles).toHaveBeenCalledWith({
        fileIds: ["f1"],
        place: eventPlace,
        organizationId: "org-1",
      }),
    );
    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Removed from this event", type: "success" }),
      ),
    );
  });

  it("permanently deletes a file that lives in this event", async () => {
    listFilePlaces.mockResolvedValue({
      f1: { home: { place: eventPlace, path: ["Events", "2026-08-02 · Gig"] }, links: [] },
    });
    removeFiles.mockResolvedValue({ removedFileIds: ["f1"], deletedFileIds: ["f1"] });
    const user = userEvent.setup();
    renderWithFiles([makeEventFile({ home: eventPlace })]);

    await chooseDelete(user);

    expect(await screen.findByText("Permanently delete this file?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Permanently delete" }));

    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: "File deleted", type: "success" }),
      ),
    );
  });
});

describe("SuspendedEventAttachments bulk removal", () => {
  it("states how many shortcuts are removed and how many files are permanently deleted", async () => {
    removeFiles.mockResolvedValue({ removedFileIds: ["f1", "f2"], deletedFileIds: ["f2"] });
    const user = userEvent.setup();
    renderWithFiles([
      makeEventFile(),
      makeEventFile({
        id: "f2",
        filename: "take2.mp3",
        originalFilename: "take2.mp3",
        home: eventPlace,
      }),
    ]);

    for (const name of ["demo.mp3", "take2.mp3"]) {
      await user.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
      await user.click(await screen.findByRole("menuitem", { name: "Select" }));
    }
    await user.click(screen.getByRole("button", { name: "Actions for selected files" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));

    expect(await screen.findByText("Remove 2 files?")).toBeInTheDocument();
    expect(screen.getByText(/1 shortcut will be removed from here/)).toBeInTheDocument();
    expect(screen.getByText(/1 file will be permanently deleted/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "1 file removed from here, 1 file permanently deleted",
          type: "success",
        }),
      ),
    );
  });
});

describe("SuspendedEventAttachments", () => {
  it("shows the empty state and an upload button when there are no files", async () => {
    renderWithFiles([]);
    expect(await screen.findByText("No files yet")).toBeInTheDocument();
    expect(screen.getByLabelText("Add files", { selector: "input" })).toBeInTheDocument();
  });

  it("renders every linked file grouped by tab", async () => {
    const user = userEvent.setup();
    renderWithFiles([
      makeEventFile(),
      makeEventFile({
        id: "f2",
        kind: "document",
        mimeType: "application/pdf",
        sizeBytes: 20,
        filename: "setlist.pdf",
        originalFilename: "setlist.pdf",
        downloadUrl: "https://example.com/setlist.pdf",
      }),
    ]);

    expect(await screen.findByText("demo.mp3")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Misc/ }));
    expect(screen.getByText("setlist.pdf")).toBeInTheDocument();
  });

  it("shows an upgrade prompt linking to plan settings when an upload hits the storage quota", async () => {
    uploadRejection = Object.assign(new Error("Quota exceeded: storageBytes"), {
      data: { quota: { limitName: "storageBytes", limit: 1000, current: 950 } },
    });
    vi.spyOn(driveResource, "useUploadFileMutation").mockImplementation(useFailingUploadMutation);

    const user = userEvent.setup();
    renderWithFiles([]);
    const input = screen.getByLabelText("Add files", { selector: "input" });
    await user.upload(input, makeFile());

    expect(await screen.findByText(/reached its plan limit/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "View plan" });
    expect(link).toHaveAttribute("data-to", "/projects/$projectSlug/settings");
    expect(link).toHaveAttribute("data-params", JSON.stringify({ projectSlug: "acme-inc" }));
  });

  it("shows a file-too-large message, not the project-full message, when an upload hits the max file size", async () => {
    uploadRejection = Object.assign(new Error("Quota exceeded: maxFileSizeBytes"), {
      data: { quota: { limitName: "maxFileSizeBytes", limit: 1000, current: 2000 } },
    });
    vi.spyOn(driveResource, "useUploadFileMutation").mockImplementation(useFailingUploadMutation);

    const user = userEvent.setup();
    renderWithFiles([]);
    const input = screen.getByLabelText("Add files", { selector: "input" });
    await user.upload(input, makeFile());

    expect(await screen.findByText(/too large for your plan/)).toBeInTheDocument();
    expect(screen.queryByText(/reached its plan limit/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View plan" })).not.toBeInTheDocument();
  });

  it("shows the generic upload-failed message for a non-quota upload error", async () => {
    uploadRejection = new Error("Upload failed");
    vi.spyOn(driveResource, "useUploadFileMutation").mockImplementation(useFailingUploadMutation);

    const user = userEvent.setup();
    renderWithFiles([]);
    const input = screen.getByLabelText("Add files", { selector: "input" });
    await user.upload(input, makeFile());

    expect(await screen.findByText("Upload failed")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View plan" })).not.toBeInTheDocument();
  });
});
