import { Suspense, useEffect, useRef, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { useLingui } from "@lingui/react/macro";
import { ChevronRight, ListMusic, X } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { ListEmptyState } from "@/components/ui/list-empty-state";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { EventDetail, EventDialog, type EventDialogState } from "@/ui/event-calendar";
import type { MarkdownSaveStatus } from "@/components/ui/markdown-editor";
import {
  getEventQueryOptions,
  useDeleteEventMutation,
  useUpdateEventMutation,
} from "@/services/resources/calendar";
import {
  getEventPlaylistsQueryOptions,
  useAttachPlaylistToEventMutation,
  useDetachPlaylistFromEventMutation,
} from "@/services/resources/playlist";
import { fromViewEvent, toViewEvent } from "@/lib/calendar-events";
import { useSyncPageMeta } from "@/contexts/page-meta";
import { SuspendedFolderDeletionSummary } from "@/components/features/drive/suspended-folder-deletion-summary";
import { SuspendedEventAttachments } from "./suspended-event-attachments";
import { PlaylistPickerCombobox } from "@/components/features/playlist/playlist-picker-combobox";
import { SuspendedPlaylistSongs } from "@/components/features/playlist/suspended-playlist-songs";
import { SuspendedEventExpenses } from "@/components/features/expense/suspended-event-expenses";

export interface SuspendedEventDetailProps {
  eventId: string;
  organizationId: string;
  pathname: string;
  onBack: () => void;
  projectSlug: string;
}

function EventDetailContent({
  projectSlug,
  eventId,
  organizationId,
  pathname,
  onBack,
}: SuspendedEventDetailProps) {
  const { t } = useLingui();
  const { data: event } = useSuspenseQuery(getEventQueryOptions({ eventId, organizationId }));
  const { data: eventPlaylists } = useSuspenseQuery(
    getEventPlaylistsQueryOptions({ eventId, organizationId }),
  );
  const viewEvent = toViewEvent(event);
  const [dialogState, setDialogState] = useState<EventDialogState>(null);
  const [canDelete, setCanDelete] = useState(false);
  const [description, setDescription] = useState(() => viewEvent.description ?? "");
  const descriptionRef = useRef(description);
  descriptionRef.current = description;
  const savedDescriptionRef = useRef(description);
  const viewEventRef = useRef(viewEvent);
  viewEventRef.current = viewEvent;

  useSyncPageMeta(pathname, viewEvent.title, viewEvent.title);

  const updateEventMutation = useUpdateEventMutation({
    onSuccess: () => setDialogState(null),
  });
  const updateDescriptionMutation = useUpdateEventMutation({
    onError: () => toast.add({ type: "error", title: t`Failed to save description` }),
  });
  const deleteEventMutation = useDeleteEventMutation({
    organizationId,
    onSuccess: () => {
      toast.add({ type: "success", title: t`Event deleted` });
      onBack();
    },
  });
  const attachPlaylistMutation = useAttachPlaylistToEventMutation({ organizationId });
  const detachPlaylistMutation = useDetachPlaylistFromEventMutation({ organizationId });

  const saveDescription = () => {
    if (descriptionRef.current === savedDescriptionRef.current) return;
    savedDescriptionRef.current = descriptionRef.current;
    updateDescriptionMutation.mutate({
      id: viewEventRef.current.id,
      ...fromViewEvent({
        ...viewEventRef.current,
        description: descriptionRef.current || undefined,
      }),
    });
  };

  useEffect(() => {
    return () => saveDescription();
  }, [eventId, updateDescriptionMutation.mutate]);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.add({ type: "success", title: t`Link copied to clipboard` });
  };

  const handleSubmit = async (updated: typeof viewEvent) => {
    await updateEventMutation.mutateAsync({ id: updated.id, ...fromViewEvent(updated) });
  };

  const handleDescriptionChange = (markdown: string) => {
    setDescription(markdown);
  };

  const descriptionSaveStatus: MarkdownSaveStatus = updateDescriptionMutation.isPending
    ? "saving"
    : updateDescriptionMutation.isSuccess
      ? "saved"
      : "idle";

  const handleDelete = async () => {
    await deleteEventMutation
      .mutateAsync({ id: viewEvent.id })
      .catch(() => toast.add({ type: "error", title: t`Couldn't delete the event` }));
  };
  const deleteSummary = (
    <SuspendedFolderDeletionSummary
      folderIds={[event.folderId]}
      organizationId={organizationId}
      onReadyChange={setCanDelete}
    />
  );

  return (
    <>
      <EventDetail
        event={viewEvent}
        description={description}
        onDescriptionChange={handleDescriptionChange}
        onDescriptionBlur={saveDescription}
        descriptionSaveStatus={descriptionSaveStatus}
        onShare={handleShare}
        onEdit={() => setDialogState({ mode: "edit", event: viewEvent })}
        onDelete={handleDelete}
        deleteDisabled={!canDelete}
        deleteSummary={deleteSummary}
        attachments={<SuspendedEventAttachments event={event} organizationId={organizationId} />}
        playlistsList={
          <>
            {eventPlaylists.length === 0 && (
              <ListEmptyState
                icon={<ListMusic />}
                title={t`No playlists for this event`}
                description={t`Add the setlist you'll play with the + button.`}
              />
            )}
            {eventPlaylists.map((playlist) => (
              <Collapsible key={playlist.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <CollapsibleTrigger className="group flex items-center gap-1.5 text-sm font-medium">
                    <ChevronRight className="size-4 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90" />
                    {playlist.title}
                  </CollapsibleTrigger>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t`Remove playlist`}
                    onClick={() =>
                      detachPlaylistMutation.mutate({
                        playlistId: playlist.id,
                        eventId: viewEvent.id,
                      })
                    }
                  >
                    <X />
                  </Button>
                </div>
                <CollapsibleContent>
                  <SuspendedPlaylistSongs
                    playlistId={playlist.id}
                    organizationId={organizationId}
                    projectSlug={projectSlug}
                  />
                </CollapsibleContent>
              </Collapsible>
            ))}
          </>
        }
        addPlaylistPicker={
          <PlaylistPickerCombobox
            organizationId={organizationId}
            selectedPlaylists={eventPlaylists}
            onAdd={(playlistId) =>
              attachPlaylistMutation.mutate({ playlistId, eventId: viewEvent.id })
            }
          />
        }
        expensesSection={
          <SuspendedEventExpenses organizationId={organizationId} eventId={viewEvent.id} />
        }
      />
      <EventDialog
        state={dialogState}
        defaultOrganizationId={organizationId}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
        deleteDisabled={!canDelete}
        deleteSummary={deleteSummary}
      />
    </>
  );
}

function EventDetailSkeleton() {
  return (
    <div className="flex flex-wrap-reverse gap-9">
      <div className="flex min-w-[280px] flex-[999_1_400px] flex-col gap-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
      <div className="flex min-w-[200px] max-w-[280px] flex-[1_1_220px] flex-col gap-2">
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}

function EventDetailError({ error, onBack }: { error: unknown; onBack: () => void }) {
  const { t } = useLingui();
  const isNotFound = error instanceof TRPCClientError && error.data?.code === "NOT_FOUND";

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">
        {isNotFound ? t`Event not found` : t`Something went wrong`}
      </h1>
      {isNotFound && (
        <p className="text-muted-foreground">{t`This event doesn't exist or has been deleted.`}</p>
      )}
      <Button type="button" onClick={onBack}>
        {t`Back to calendar`}
      </Button>
    </div>
  );
}

export function SuspendedEventDetail({
  eventId,
  organizationId,
  pathname,
  onBack,
  projectSlug,
}: SuspendedEventDetailProps) {
  return (
    <ErrorBoundary
      fallbackRender={({ error }) => <EventDetailError error={error} onBack={onBack} />}
    >
      <Suspense fallback={<EventDetailSkeleton />}>
        <EventDetailContent
          projectSlug={projectSlug}
          eventId={eventId}
          organizationId={organizationId}
          pathname={pathname}
          onBack={onBack}
        />
      </Suspense>
    </ErrorBoundary>
  );
}
