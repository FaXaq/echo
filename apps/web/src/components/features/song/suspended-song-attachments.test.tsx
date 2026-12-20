import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@/lib/test-utils";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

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

import { SuspendedSongAttachments } from "./suspended-song-attachments";
import { makeFolderFile } from "@/components/features/drive/test-fixtures";
import { getFolderFilesQueryOptions } from "@/services/resources/drive";
import { getSongAudioVersionsQueryOptions } from "@/services/resources/song";

describe("SuspendedSongAttachments", () => {
  it("badges the song's versions and offers to remove a file from the song", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const file = makeFolderFile();
    client.setQueryData(
      getFolderFilesQueryOptions({ folderId: "folder-1", organizationId: "org-1" }).queryKey,
      [file, makeFolderFile({ id: "f2", filename: "idea.mp3" })],
    );
    client.setQueryData(
      getSongAudioVersionsQueryOptions({ songId: "song-1", organizationId: "org-1" }).queryKey,
      {
        demo: [
          {
            ...file,
            role: "demo",
            version: 2,
            linkedAt: "2026-08-02T09:30:00.000Z",
            linkedBy: "user-1",
          },
        ],
        final: [],
      },
    );
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={client}>
        <SuspendedSongAttachments
          song={{ id: "song-1", title: "Empty Road", folderId: "folder-1" }}
          organizationId="org-1"
        />
      </QueryClientProvider>,
    );

    expect(await screen.findAllByText("Demo v2")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Actions for idea.mp3" }));
    expect(await screen.findByText("Remove from song")).toBeInTheDocument();
    expect(screen.getByText("Delete")).toBeInTheDocument();
  });
});
