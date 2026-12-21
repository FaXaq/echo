import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useLingui } from "@lingui/react/macro";
import {
  CalendarDays,
  CalendarPlus,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  ListMusic,
  ListPlus,
  Music,
  Plus,
} from "lucide-react";
import { match } from "ts-pattern";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { folderDisplayName, folderDisplayPath } from "@/lib/drive-folder-name";
import { formatDriveSearchLocation } from "@/lib/drive-search";
import { formatEventWhen } from "@/lib/event-format";
import { foldText, parseSearchDate } from "@/lib/search-text";
import { getOrganizationSearchQueryOptions, type SearchResult } from "@/services/resources/search";
import { checkRolePermission, getActiveMemberRoleQueryOptions } from "@/services/resources/session";

const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;
const SEARCH_DEBOUNCE_MS = 300;

const FILE_ICON = {
  audio: <FileAudio />,
  video: <FileVideo />,
  image: <FileImage />,
  document: <FileText />,
};

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  projectSlug: string;
}

export function CommandPalette({ open, onOpenChange, ...props }: CommandPaletteProps) {
  const { t } = useLingui();

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t`Search`}
      description={t`Search this project or create something`}
      className="sm:max-w-lg"
    >
      <CommandPaletteContent {...props} onClose={() => onOpenChange(false)} />
    </CommandDialog>
  );
}

// Plain useQuery instead of Suspense: a search box has nothing to suspend on until text is typed.
function CommandPaletteContent({
  organizationId,
  projectSlug,
  onClose,
}: Omit<CommandPaletteProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { t } = useLingui();
  const [text, setText] = useState("");
  const query = text.trim();
  const isSearchable = query.length >= MIN_QUERY_LENGTH;

  const [debouncedQuery, setDebouncedQuery] = useState(query);
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [query]);
  const isSearchReady = isSearchable && debouncedQuery === query;

  const { data, isError } = useQuery({
    ...getOrganizationSearchQueryOptions({
      organizationId,
      query: debouncedQuery,
      dateRange: parseSearchDate(debouncedQuery) ?? undefined,
    }),
    enabled: isSearchReady,
  });
  const results = isSearchReady ? (data ?? []) : [];

  const actions = useCreateActions({ organizationId, projectSlug }).filter((action) =>
    foldText(action.label).includes(foldText(query)),
  );
  const describeResult = useDescribeResult(projectSlug);

  const runAndClose = (run: () => void) => {
    onClose();
    run();
  };

  const status = match({
    isSearchable,
    isSearchReady,
    isError,
    isLoaded: data !== undefined,
    isEmpty: results.length === 0 && actions.length === 0,
  })
    .with({ isSearchable: false }, () => null)
    .with({ isSearchReady: false }, () => t`Searching…`)
    .with({ isError: true }, () => t`Search failed`)
    .with({ isLoaded: false }, () => t`Searching…`)
    .with({ isEmpty: true }, () => t`No matches`)
    .otherwise(() => null);

  return (
    <Command shouldFilter={false}>
      <CommandInput
        value={text}
        onValueChange={setText}
        maxLength={MAX_QUERY_LENGTH}
        placeholder={t`Search or create…`}
      />
      <CommandList>
        {actions.length > 0 && (
          <CommandGroup heading={t`Create`}>
            {actions.map((action) => (
              <CommandItem
                key={action.id}
                value={`create:${action.id}`}
                onSelect={() => runAndClose(action.run)}
              >
                {action.icon}
                {action.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {results.length > 0 && (
          <CommandGroup heading={t`Results`}>
            {results.map((result) => {
              const { id, icon, label, details, open } = describeResult(result);
              return (
                <CommandItem key={id} value={id} onSelect={() => runAndClose(open)}>
                  {icon}
                  <span className="truncate">{label}</span>
                  <CommandShortcut className="max-w-1/2 shrink-0 truncate tracking-normal sm:max-w-2/3">
                    {details.filter(Boolean).join(" · ")}
                  </CommandShortcut>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}
      </CommandList>
      <p role="status" className={status ? "m-0 py-6 text-center text-sm" : "sr-only"}>
        {status}
      </p>
    </Command>
  );
}

function useCreateActions({
  organizationId,
  projectSlug,
}: {
  organizationId: string;
  projectSlug: string;
}) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { data: member } = useQuery(getActiveMemberRoleQueryOptions({ organizationId }));
  if (!member) return [];

  const { role } = member;
  const params = { projectSlug };
  const search = { create: true };

  return [
    {
      id: "event",
      label: t`New event`,
      icon: <CalendarPlus />,
      isAllowed: checkRolePermission({ role, permissions: { calendarEvent: ["create"] } }),
      run: () => navigate({ to: "/projects/$projectSlug/calendar", params, search }),
    },
    {
      id: "song",
      label: t`New song`,
      icon: <Plus />,
      isAllowed: checkRolePermission({ role, permissions: { song: ["create"] } }),
      run: () => navigate({ to: "/projects/$projectSlug/songs", params, search }),
    },
    {
      id: "playlist",
      label: t`New playlist`,
      icon: <ListPlus />,
      isAllowed: checkRolePermission({ role, permissions: { playlist: ["create"] } }),
      run: () => navigate({ to: "/projects/$projectSlug/playlists", params, search }),
    },
  ].filter((action) => action.isAllowed);
}

type ResultDescription = {
  id: string;
  icon: ReactNode;
  label: string;
  details: (string | null)[];
  open: () => void;
};

function useDescribeResult(projectSlug: string) {
  const { t, i18n } = useLingui();
  const navigate = useNavigate();

  const openFolder = (folderId: string | null) =>
    folderId
      ? navigate({
          to: "/projects/$projectSlug/drive/$folderId",
          params: { projectSlug, folderId },
        })
      : navigate({ to: "/projects/$projectSlug/drive", params: { projectSlug } });

  return (result: SearchResult): ResultDescription => {
    const id = `${result.type}:${result.id}`;

    switch (result.type) {
      case "event":
        return {
          id,
          icon: <CalendarDays />,
          label: result.title,
          details: [t`Event`, formatEventWhen(result, i18n.locale)],
          open: () =>
            navigate({
              to: "/projects/$projectSlug/calendar/$eventId",
              params: { projectSlug, eventId: result.id },
            }),
        };
      case "song":
        return {
          id,
          icon: <Music />,
          label: result.title,
          details: [t`Song`, result.artist],
          open: () =>
            navigate({
              to: "/projects/$projectSlug/songs/$songId",
              params: { projectSlug, songId: result.id },
            }),
        };
      case "playlist":
        return {
          id,
          icon: <ListMusic />,
          label: result.title,
          details: [t`Playlist`],
          open: () =>
            navigate({
              to: "/projects/$projectSlug/playlists/$playlistId",
              params: { projectSlug, playlistId: result.id },
            }),
        };
      case "folder":
        return {
          id,
          icon: <Folder />,
          label: folderDisplayName(t, result),
          details: [t`Folder`, formatDriveSearchLocation(folderDisplayPath(t, result))],
          open: () => openFolder(result.id),
        };
      case "file":
        return {
          id: `${id}:${result.folderId}`,
          icon: FILE_ICON[result.kind],
          label: result.filename,
          details: [t`File`, formatDriveSearchLocation(folderDisplayPath(t, result))],
          open: () => openFolder(result.folderId),
        };
    }
  };
}
