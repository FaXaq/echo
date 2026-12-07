import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { DriveLocation } from "@echo/modules/drive/domain";
import { beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { render, screen, waitFor, within } from "@/lib/test-utils";

const navigate = vi.fn();
const listFilePlaces = vi.fn();
const removeFiles = vi.fn();
const previewFolderDelete = vi.fn();
const deleteFolder = vi.fn();
const toastAdd = vi.fn();
const listFolderContents = vi.fn();

vi.mock("@/services/api-client", () => ({
  apiClient: {
    drive: {
      listFolderContents: { query: (input: unknown) => listFolderContents(input) },
      listFilePlaces: { query: (input: unknown) => listFilePlaces(input) },
      removeFiles: { mutate: (input: unknown) => removeFiles(input) },
      previewFolderDelete: { query: (input: unknown) => previewFolderDelete(input) },
      deleteFolder: { mutate: (input: unknown) => deleteFolder(input) },
    },
  },
}));
vi.mock("@/components/ui/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/ui/toast")>()),
  toast: { add: (options: unknown) => toastAdd(options) },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
  Link: ({ children }: { children?: React.ReactNode }) => <a href="#">{children}</a>,
}));
vi.mock("./drive-search-combobox", () => ({
  DriveSearchCombobox: () => <input aria-label="Search drive" />,
}));
vi.mock("./suspended-drive-quota-bar", () => ({ SuspendedDriveQuotaBar: () => null }));

import { DriveExplorer } from "./drive-explorer";
import type { Place } from "@echo/modules/drive/domain";
import {
  getDriveLocationPathQueryKey,
  listFolderContentsQueryOptions,
  type FolderContents,
  type OrganizationFile,
} from "@/services/resources/drive";
import { selfListOrganizations } from "@/services/resources/organization";

function makeClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(selfListOrganizations().queryKey, [
    { id: "org-1", name: "Acme", slug: "acme", isPersonal: false, logoPattern: [] },
  ]);
  return client;
}

function seedLocation(
  client: QueryClient,
  location: DriveLocation,
  contents: Partial<FolderContents> | null,
  path: { name: string; location: DriveLocation }[] = [],
) {
  if (contents) {
    client.setQueryData(
      listFolderContentsQueryOptions({
        location,
        organizationId: "org-1",
        sort: "name",
        order: "asc",
      }).queryKey,
      { folders: [], systemFolders: [], files: [], ...contents },
    );
  }
  client.setQueryData(getDriveLocationPathQueryKey({ location, organizationId: "org-1" }), path);
}

function explorer(client: QueryClient, location: DriveLocation) {
  return (
    <QueryClientProvider client={client}>
      <DriveExplorer
        organizationId="org-1"
        projectSlug="acme"
        location={location}
        sort="name"
        order="asc"
        onSortChange={() => {}}
      />
    </QueryClientProvider>
  );
}

function renderExplorer(
  location: DriveLocation,
  contents: Partial<FolderContents> = {},
  path: { name: string; location: DriveLocation }[] = [],
) {
  const client = makeClient();
  seedLocation(client, location, contents, path);
  return render(explorer(client, location));
}

const folder = {
  id: "folder-1",
  organizationId: "org-1",
  parentFolderId: null,
  name: "Demos",
  createdAt: "2026-08-02T09:30:00.000Z",
  updatedAt: "2026-08-02T09:30:00.000Z",
  sizeBytes: 0,
};

function makeFile(id: string, filename: string, home: Place = { kind: "root" }): OrganizationFile {
  return {
    id,
    organizationId: "org-1",
    uploadedBy: "user-1",
    uploadedByName: "Jane Doe",
    kind: "document",
    mimeType: "application/pdf",
    sizeBytes: 1000,
    durationSeconds: null,
    width: null,
    height: null,
    hasThumbnail: false,
    filename,
    originalFilename: filename,
    s3Key: `key-${id}`,
    status: "uploaded",
    home,
    createdAt: "2026-08-02T09:30:00.000Z",
    updatedAt: "2026-08-02T09:30:00.000Z",
  };
}

async function selectRow(user: ReturnType<typeof userEvent.setup>, label: string) {
  const cell = (await screen.findByLabelText(label)).closest("td");
  if (!cell) throw new Error(`No cell for ${label}`);
  await user.click(cell);
}

beforeEach(() => {
  vi.clearAllMocks();
  listFolderContents.mockReset();
});

describe("DriveExplorer system folders", () => {
  it("renders Events and Songs rows first at Drive root", async () => {
    renderExplorer(
      { kind: "root" },
      {
        folders: [folder],
        systemFolders: [
          { location: { kind: "events" }, name: "Events", sizeBytes: 0 },
          { location: { kind: "songs" }, name: "Songs", sizeBytes: 0 },
        ],
      },
    );

    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(4));
    const names = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).queryByText(/^(Events|Songs|Demos)$/)?.textContent);
    expect(names).toEqual(["Events", "Songs", "Demos"]);
  });

  it("renders every Event system folder row without duplicate keys", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    renderExplorer(
      { kind: "events" },
      {
        systemFolders: [
          { location: { kind: "event", id: "event-1" }, name: "Gig A", sizeBytes: 0 },
          { location: { kind: "event", id: "event-2" }, name: "Gig B", sizeBytes: 0 },
        ],
      },
    );

    expect(await screen.findByText("Gig A")).toBeInTheDocument();
    expect(screen.getByText("Gig B")).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringContaining("same key"),
      expect.anything(),
    );
    consoleError.mockRestore();
  });

  it("does not select or offer actions on system folder rows", async () => {
    renderExplorer(
      { kind: "root" },
      { systemFolders: [{ location: { kind: "events" }, name: "Events", sizeBytes: 0 }] },
    );

    const row = (await screen.findByText("Events")).closest("tr");
    expect(row).not.toBeNull();
    expect(within(row!).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(within(row!).queryByRole("button")).not.toBeInTheDocument();
  });

  it("navigates to a system folder with the keyboard", async () => {
    const user = userEvent.setup();
    renderExplorer(
      { kind: "root" },
      { systemFolders: [{ location: { kind: "events" }, name: "Events", sizeBytes: 0 }] },
    );

    const row = (await screen.findByText("Events")).closest("tr");
    row?.focus();
    await user.keyboard("{Enter}");

    expect(navigate).toHaveBeenCalledWith({
      to: "/projects/$projectSlug/drive/events",
      params: { projectSlug: "acme" },
    });
  });

  it("does not offer upload or New folder in the Events root", async () => {
    renderExplorer({ kind: "events" });

    expect(await screen.findByText("No events yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /upload/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Upload files")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /new folder/i })).not.toBeInTheDocument();
  });

  it("renders an empty state in the Songs root", async () => {
    renderExplorer({ kind: "songs" });

    expect(await screen.findByText("No songs yet")).toBeInTheDocument();
  });

  it("hides New folder inside an event folder but keeps upload", async () => {
    renderExplorer({ kind: "event", id: "event-1" });

    expect(await screen.findByRole("button", { name: /upload/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /new folder/i })).not.toBeInTheDocument();
  });

  it("offers New folder and upload at Drive root", async () => {
    renderExplorer({ kind: "root" });

    expect(await screen.findByRole("button", { name: /new folder/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /upload/i })).toBeInTheDocument();
  });
});

describe("DriveExplorer loading", () => {
  it("shows the table skeleton, not a page skeleton, on first load", async () => {
    listFolderContents.mockReturnValue(new Promise(() => {}));
    const client = makeClient();
    seedLocation(client, { kind: "root" }, null);
    render(explorer(client, { kind: "root" }));

    expect(await screen.findByTestId("drive-table-skeleton")).toBeInTheDocument();
    expect(screen.getByLabelText("Search drive")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /new folder/i })).toBeInTheDocument();
  });

  it("keeps the toolbar and search mounted while the next folder's contents load", async () => {
    listFolderContents.mockReturnValue(new Promise(() => {}));
    const client = makeClient();
    seedLocation(client, { kind: "root" }, { folders: [folder] });
    const next: DriveLocation = { kind: "folder", id: "folder-1" };
    seedLocation(client, next, null, [{ name: "Demos", location: next }]);
    const { rerender } = render(explorer(client, { kind: "root" }));
    expect(await screen.findByText("Demos")).toBeInTheDocument();
    const search = screen.getByLabelText("Search drive");
    const newFolder = screen.getByRole("button", { name: /new folder/i });

    rerender(explorer(client, next));

    expect(await screen.findByTestId("drive-table-skeleton")).toBeInTheDocument();
    expect(search).toBeInTheDocument();
    expect(newFolder).toBeInTheDocument();
  });
});

describe("DriveExplorer removal", () => {
  const event = { kind: "event", id: "event-1" } as const;
  const eventPath = [{ name: "Gig", location: event }];

  async function openRowMenuItem(
    user: ReturnType<typeof userEvent.setup>,
    rowText: string,
    item: string,
  ) {
    await user.pointer({
      keys: "[MouseRight]",
      target: (await screen.findByText(rowText)).closest("tr")!,
    });
    await user.click(await screen.findByRole("menuitem", { name: item }));
  }

  it("only unlinks a shortcut and says where the file stays", async () => {
    listFilePlaces.mockResolvedValue({
      f1: { home: { place: { kind: "folder", id: "folder-1" }, path: ["Demos"] }, links: [] },
    });
    removeFiles.mockResolvedValue({ removedFileIds: ["f1"], deletedFileIds: [] });
    const user = userEvent.setup();
    renderExplorer(
      event,
      { files: [makeFile("f1", "a.pdf", { kind: "folder", id: "folder-1" })] },
      eventPath,
    );
    await openRowMenuItem(user, "a.pdf", "Remove from Gig");

    expect(await screen.findByText("Remove from Gig?")).toBeInTheDocument();
    expect(
      screen.getByText("Only the link is removed. The file stays in Demos."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() =>
      expect(removeFiles).toHaveBeenCalledWith({
        fileIds: ["f1"],
        place: event,
        organizationId: "org-1",
      }),
    );
    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Removed from Gig", type: "success" }),
      ),
    );
  });

  it("opens a shortcut's home from its menu", async () => {
    const user = userEvent.setup();
    renderExplorer(
      event,
      { files: [makeFile("f1", "a.pdf", { kind: "folder", id: "folder-1" })] },
      eventPath,
    );
    await openRowMenuItem(user, "a.pdf", "Show file location");

    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({ params: { projectSlug: "acme", folderId: "folder-1" } }),
    );
  });

  it("permanently deletes a file removed from its home and lists the links it loses", async () => {
    listFilePlaces.mockResolvedValue({
      f1: {
        home: { place: { kind: "root" }, path: [] },
        links: [{ place: { kind: "song", id: "song-1" }, path: ["Songs", "Intro"] }],
      },
    });
    removeFiles.mockResolvedValue({ removedFileIds: ["f1"], deletedFileIds: ["f1"] });
    const user = userEvent.setup();
    renderExplorer({ kind: "root" }, { files: [makeFile("f1", "a.pdf")] });
    await openRowMenuItem(user, "a.pdf", "Delete");

    expect(await screen.findByText("Permanently delete this file?")).toBeInTheDocument();
    expect(screen.getByText("Songs › Intro")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Permanently delete" }));

    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: "File deleted", type: "success" }),
      ),
    );
  });

  it("uses neutral wording when removing a file fails", async () => {
    listFilePlaces.mockResolvedValue({
      f1: { home: { place: { kind: "root" }, path: [] }, links: [] },
    });
    removeFiles.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderExplorer(event, { files: [makeFile("f1", "a.pdf")] }, eventPath);
    await openRowMenuItem(user, "a.pdf", "Remove from Gig");
    await user.click(await screen.findByRole("button", { name: "Remove" }));

    await waitFor(() =>
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't remove file", type: "error" }),
      ),
    );
  });

  it("counts shortcuts and homed files of a bulk removal without asking the server", async () => {
    removeFiles.mockResolvedValue({ removedFileIds: ["f1", "f2"], deletedFileIds: ["f2"] });
    const user = userEvent.setup();
    renderExplorer(
      event,
      { files: [makeFile("f1", "a.pdf"), makeFile("f2", "b.pdf", event)] },
      eventPath,
    );
    await selectRow(user, "Select a.pdf");
    await selectRow(user, "Select b.pdf");
    await user.click(screen.getByRole("button", { name: "Selection actions" }));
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
    expect(listFilePlaces).not.toHaveBeenCalled();
  });

  it("keeps the folder Delete button disabled until the count loads", async () => {
    let resolvePreview: (value: { fileCount: number }) => void = () => {};
    previewFolderDelete.mockReturnValue(
      new Promise((resolve) => {
        resolvePreview = resolve;
      }),
    );
    const user = userEvent.setup();
    renderExplorer({ kind: "root" }, { folders: [folder] });
    await openRowMenuItem(user, "Demos", "Delete");

    expect(await screen.findByText("Counting files…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();

    resolvePreview({ fileCount: 2 });
    await screen.findByText(/2 files will be permanently deleted/);
    expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
  });

  it("does not let a folder be deleted when the count fails to load", async () => {
    previewFolderDelete.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderExplorer({ kind: "root" }, { folders: [folder] });
    await openRowMenuItem(user, "Demos", "Delete");

    await screen.findByText(/Couldn't count the files/);
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(previewFolderDelete).toHaveBeenCalledWith({ id: "folder-1", organizationId: "org-1" });
  });
});

describe("DriveExplorer item count", () => {
  it("counts system folders", async () => {
    renderExplorer(
      { kind: "events" },
      {
        systemFolders: [
          { location: { kind: "event", id: "e1" }, name: "Gig", sizeBytes: 0 },
          { location: { kind: "event", id: "e2" }, name: "Rehearsal", sizeBytes: 0 },
        ],
      },
    );

    expect(await screen.findByText("2 items")).toBeInTheDocument();
  });
});

describe("DriveExplorer folder sizes", () => {
  it("shows the size of folders and system folders", async () => {
    renderExplorer(
      { kind: "root" },
      {
        folders: [{ ...folder, sizeBytes: 2 * 1024 * 1024 }],
        systemFolders: [{ location: { kind: "events" }, name: "Events", sizeBytes: 3 * 1024 }],
      },
    );

    const folderRow = (await screen.findByText("Demos")).closest("tr");
    const systemRow = screen.getByText("Events").closest("tr");
    expect(within(folderRow!).getByText("2.0 MB")).toBeInTheDocument();
    expect(within(systemRow!).getByText("3 KB")).toBeInTheDocument();
  });
});
