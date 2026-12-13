import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@/lib/test-utils";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children?: React.ReactNode }) => <a href="#">{children}</a>,
  useNavigate: () => vi.fn(),
}));

import { DriveExplorer } from "./drive-explorer";
import { useDriveClipboard } from "./drive-clipboard";
import { makeFolderFile } from "./test-fixtures";
import {
  getFolderContentsQueryOptions,
  getFolderPathQueryKey,
  type Folder,
} from "@/services/resources/drive";
import { selfListOrganizations } from "@/services/resources/organization";

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: "folder-1",
    organizationId: "org-1",
    parentFolderId: null,
    name: "Demos",
    managed: false,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function renderDrive({ path = [], folders = [] }: { path?: Folder[]; folders?: Folder[] }) {
  const folderId = path.at(-1)?.id ?? null;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(
    getFolderContentsQueryOptions({ folderId, organizationId: "org-1", sort: "name", order: "asc" })
      .queryKey,
    { folders, files: [makeFolderFile()] },
  );
  client.setQueryData(getFolderPathQueryKey({ folderId, organizationId: "org-1" }), path);
  client.setQueryData(selfListOrganizations().queryKey, []);
  return render(
    <QueryClientProvider client={client}>
      <DriveExplorer
        organizationId="org-1"
        projectSlug="acme"
        folderId={folderId}
        sort="name"
        order="asc"
        onSortChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

const openActions = async (name: string) =>
  userEvent.click(await screen.findByRole("button", { name: `Actions for ${name}` }));

describe("DriveExplorer", () => {
  beforeEach(() => useDriveClipboard.setState({ organizationId: null, fileIds: [] }));

  it("offers only Delete at the root, and both actions inside a folder", async () => {
    const { unmount } = renderDrive({});
    await openActions("demo.mp3");
    expect(await screen.findByText("Delete")).toBeInTheDocument();
    expect(screen.queryByText("Remove from folder")).not.toBeInTheDocument();
    unmount();

    renderDrive({ path: [makeFolder()] });
    await openActions("demo.mp3");
    expect(await screen.findByText("Remove from folder")).toBeInTheDocument();
    expect(screen.getByText("Delete")).toBeInTheDocument();
  });

  it("doesn't let a managed folder be renamed or deleted", async () => {
    renderDrive({ folders: [makeFolder({ name: "Songs", managed: true })] });
    await openActions("Songs");
    expect(await screen.findByText("Download")).toBeInTheDocument();
    expect(screen.queryByText("Rename")).not.toBeInTheDocument();
    expect(screen.queryByText("Delete")).not.toBeInTheDocument();
  });

  it("offers to paste copied files, except in another project", async () => {
    useDriveClipboard.getState().copy("org-2", ["f1"]);
    const { unmount } = renderDrive({ path: [makeFolder()] });
    expect(await screen.findByText("demo.mp3")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Paste/ })).not.toBeInTheDocument();
    unmount();

    useDriveClipboard.getState().copy("org-1", ["f1", "f2"]);
    renderDrive({ path: [makeFolder()] });
    expect(await screen.findByRole("button", { name: "Paste 2 files" })).toBeInTheDocument();
  });
});
