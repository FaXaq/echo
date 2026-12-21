import { Suspense, useEffect, useState, type ReactNode } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useQueryErrorResetBoundary, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toLocale } from "@echo/i18n";
import { Trans, useLingui } from "@lingui/react/macro";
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
  RotateCw,
  SearchX,
} from "lucide-react";
import { match } from "ts-pattern";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { ListEmptyState } from "@/components/ui/list-empty-state";
import { Skeleton } from "@/components/ui/skeleton";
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

type PaletteContentProps = Omit<CommandPaletteProps, "open" | "onOpenChange"> & {
  onClose: () => void;
};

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
      <SuspendedPaletteContent {...props} onClose={() => onOpenChange(false)} />
    </CommandDialog>
  );
}

function SuspendedPaletteContent(props: PaletteContentProps) {
  const { reset } = useQueryErrorResetBoundary();

  return (
    <ErrorBoundary FallbackComponent={PaletteError} onReset={reset}>
      <Suspense fallback={<Skeleton className="m-2 h-8" />}>
        <PaletteContent {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}

function PaletteError({ resetErrorBoundary }: FallbackProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 p-4">
      <p className="m-0 text-sm text-destructive">
        <Trans>Couldn't load search</Trans>
      </p>
      <Button size="sm" variant="outline" onClick={resetErrorBoundary}>
        <Trans>Retry</Trans>
      </Button>
    </div>
  );
}

function PaletteContent({ organizationId, projectSlug, onClose }: PaletteContentProps) {
  const { t } = useLingui();
  const [text, setText] = useState("");
  const query = text.trim();
  const isSearchable = query.length >= MIN_QUERY_LENGTH;

  const [debouncedQuery, setDebouncedQuery] = useState(query);
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [query]);

  const actions = useCreateActions({ organizationId, projectSlug }).filter((action) =>
    foldText(action.label).includes(foldText(query)),
  );

  return (
    <Command shouldFilter={false}>
      <CommandInput
        autoFocus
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
                onSelect={() => {
                  onClose();
                  action.run();
                }}
              >
                {action.icon}
                {action.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <div aria-live="polite">
          {isSearchable &&
            (debouncedQuery === query ? (
              <SuspendedSearchResults
                key={query}
                organizationId={organizationId}
                projectSlug={projectSlug}
                query={query}
                hasActions={actions.length > 0}
                onClose={onClose}
              />
            ) : (
              <Searching />
            ))}
        </div>
      </CommandList>
    </Command>
  );
}

type SearchResultsProps = PaletteContentProps & { query: string; hasActions: boolean };

function SuspendedSearchResults(props: SearchResultsProps) {
  const { reset } = useQueryErrorResetBoundary();

  return (
    <ErrorBoundary FallbackComponent={SearchError} onReset={reset}>
      <Suspense fallback={<Searching />}>
        <SearchResults {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}

function Searching() {
  return (
    <p className="m-0 py-6 text-center text-sm">
      <Trans>Searching…</Trans>
    </p>
  );
}

// Retry is an item, not a button: Command takes over the Enter key.
function SearchError({ resetErrorBoundary }: FallbackProps) {
  return (
    <CommandGroup>
      <p role="alert" className="m-0 py-3 text-center text-sm text-destructive">
        <Trans>Search failed</Trans>
      </p>
      <CommandItem value="retry" onSelect={resetErrorBoundary}>
        <RotateCw />
        <Trans>Retry</Trans>
      </CommandItem>
    </CommandGroup>
  );
}

function SearchResults({
  organizationId,
  projectSlug,
  query,
  hasActions,
  onClose,
}: SearchResultsProps) {
  const { t, i18n } = useLingui();
  const describeResult = useDescribeResult(projectSlug);
  const { data: results } = useSuspenseQuery(
    getOrganizationSearchQueryOptions({
      organizationId,
      query,
      dateRange: parseSearchDate(query, toLocale(i18n.locale)) ?? undefined,
    }),
  );

  if (results.length === 0) {
    if (hasActions) return null;
    return (
      <ListEmptyState
        className="m-1 py-4"
        icon={<SearchX />}
        title={t`No matches`}
        description={t`Try another name, or a date to find an event.`}
      />
    );
  }

  return (
    <CommandGroup heading={t`Results`} aria-live="off">
      {results.map((result) => {
        const { id, icon, label, details, open } = describeResult(result);
        return (
          <CommandItem
            key={id}
            value={id}
            onSelect={() => {
              onClose();
              open();
            }}
          >
            {icon}
            <span className="truncate">{label}</span>
            <CommandShortcut className="max-w-1/2 shrink-0 truncate tracking-normal sm:max-w-2/3">
              {details.filter(Boolean).join(" · ")}
            </CommandShortcut>
          </CommandItem>
        );
      })}
    </CommandGroup>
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
  const {
    data: { role },
  } = useSuspenseQuery(getActiveMemberRoleQueryOptions({ organizationId }));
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

  return (result: SearchResult) => {
    const id = `${result.type}:${result.id}`;

    return match(result)
      .returnType<ResultDescription>()
      .with({ type: "event" }, (event) => ({
        id,
        icon: <CalendarDays />,
        label: event.title,
        details: [t`Event`, formatEventWhen(event, i18n.locale)],
        open: () =>
          navigate({
            to: "/projects/$projectSlug/calendar/$eventId",
            params: { projectSlug, eventId: event.id },
          }),
      }))
      .with({ type: "song" }, (song) => ({
        id,
        icon: <Music />,
        label: song.title,
        details: [t`Song`, song.artist],
        open: () =>
          navigate({
            to: "/projects/$projectSlug/songs/$songId",
            params: { projectSlug, songId: song.id },
          }),
      }))
      .with({ type: "playlist" }, (playlist) => ({
        id,
        icon: <ListMusic />,
        label: playlist.title,
        details: [t`Playlist`],
        open: () =>
          navigate({
            to: "/projects/$projectSlug/playlists/$playlistId",
            params: { projectSlug, playlistId: playlist.id },
          }),
      }))
      .with({ type: "folder" }, (folder) => ({
        id,
        icon: <Folder />,
        label: folderDisplayName(t, folder),
        details: [t`Folder`, formatDriveSearchLocation(folderDisplayPath(t, folder))],
        open: () => openFolder(folder.id),
      }))
      .with({ type: "file" }, (file) => ({
        id: `${id}:${file.folderId}`,
        icon: FILE_ICON[file.kind],
        label: file.filename,
        details: [t`File`, formatDriveSearchLocation(folderDisplayPath(t, file))],
        open: () => openFolder(file.folderId),
      }))
      .exhaustive();
  };
}
