import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { render, screen, within } from "@/lib/test-utils";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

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

import { SuspendedFolderAttachments } from "./suspended-folder-attachments";
import { makeFolderFile } from "./test-fixtures";
import * as driveResource from "@/services/resources/drive";

const { getFoldersOfFilesQueryOptions } = driveResource;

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

function renderWithFiles(files: driveResource.FolderFile[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(
    driveResource.getFolderFilesQueryOptions({ folderId: "folder-1", organizationId: "org-1" })
      .queryKey,
    files,
  );
  return render(
    <QueryClientProvider client={client}>
      <SuspendedFolderAttachments
        folderId="folder-1"
        organizationId="org-1"
        destinationLabel="Calendar / Gig"
        contextLabel="Gig"
        removeLabel="Remove from event"
      />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe("SuspendedFolderAttachments", () => {
  it("shows the empty state and an upload button when there are no files", async () => {
    renderWithFiles([]);
    expect(await screen.findByText("No files yet")).toBeInTheDocument();
    expect(screen.getByLabelText("Add files", { selector: "input" })).toBeInTheDocument();
  });

  it("links to the folder in the Drive", async () => {
    renderWithFiles([]);
    expect(await screen.findByRole("link", { name: "Open in Drive" })).toHaveAttribute(
      "data-params",
      JSON.stringify({ projectSlug: "acme-inc", folderId: "folder-1" }),
    );
  });

  it("renders every file of the folder grouped by tab", async () => {
    const user = userEvent.setup();
    renderWithFiles([
      makeFolderFile(),
      makeFolderFile({ id: "f2", filename: "setlist.pdf", kind: "document" }),
    ]);

    expect(await screen.findByText("demo.mp3")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Misc/ }));
    expect(screen.getByText("setlist.pdf")).toBeInTheDocument();
  });

  it("removes a file from the folder without asking for a confirmation", async () => {
    const removeFiles = vi.fn(async () => ({ filesAtRoot: 1 }));
    vi.spyOn(driveResource, "useRemoveFilesFromFolderMutation").mockImplementation(() =>
      useMutation({ mutationFn: removeFiles }),
    );
    const user = userEvent.setup();
    renderWithFiles([makeFolderFile()]);

    await user.click(await screen.findByRole("button", { name: "Actions for demo.mp3" }));
    await user.click(await screen.findByText("Remove from event"));

    expect(removeFiles.mock.calls[0]).toContainEqual({
      ids: ["f1"],
      folderId: "folder-1",
      organizationId: "org-1",
    });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("lists every folder a file will disappear from before deleting it", async () => {
    vi.spyOn(driveResource, "getFoldersOfFilesQueryOptions").mockImplementation((opts) => ({
      ...getFoldersOfFilesQueryOptions(opts),
      queryFn: async () => [
        { id: "folder-1", path: ["Events", "2026-12-13 · Gig"], rootManaged: true },
        { id: "folder-2", path: ["Demos"], rootManaged: false },
      ],
    }));
    const deleteFile = vi.fn(() => new Promise<never>(() => {}));
    vi.spyOn(driveResource, "useDeleteFileMutation").mockImplementation(() =>
      useMutation({ mutationFn: deleteFile }),
    );
    const user = userEvent.setup();
    renderWithFiles([makeFolderFile()]);

    await user.click(await screen.findByRole("button", { name: "Actions for demo.mp3" }));
    await user.click(await screen.findByText("Delete"));

    const dialog = await screen.findByRole("alertdialog");
    expect(await within(dialog).findByText("Events / 2026-12-13 · Gig")).toBeInTheDocument();
    expect(within(dialog).getByText("Demos")).toBeInTheDocument();
    expect(deleteFile).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(deleteFile).toHaveBeenCalledTimes(1);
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
