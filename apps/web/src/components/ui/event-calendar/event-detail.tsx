import { useState } from "react";
import "@/lib/dayjs";
import dayjs from "dayjs";
import { MapPin, MoreVertical, Plus, Share2, Timer, User } from "lucide-react";
import { useLingui } from "@lingui/react/macro";
import { capitalize } from "remeda";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeleteFilesOption } from "@/components/ui/delete-files-option";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EntityDetailLayout, type SidebarItem } from "@/components/ui/entity-detail-layout";
import { MarkdownEditor, type MarkdownSaveStatus } from "@/components/ui/markdown-editor";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getEventLabel, EventTypeIcon } from "./event-types";
import type { CalendarEvent } from "./types";
import { Blobatar } from "../blobatar";

export interface EventDetailProps {
  event: CalendarEvent;
  description: string;
  onDescriptionChange: (markdown: string) => void;
  onDescriptionBlur: () => void;
  descriptionSaveStatus?: MarkdownSaveStatus;
  onShare: () => void;
  onEdit: () => void;
  /* files whose home is this event; deleting it can take them along */
  storedFileCount?: number;
  onDelete: (options: { deleteFiles: boolean }) => void;
  attachments: React.ReactNode;
  playlistsList?: React.ReactNode;
  addPlaylistPicker?: React.ReactNode;
  expensesSection?: React.ReactNode;
  className?: string;
}

export function EventDetail({
  event,
  description,
  onDescriptionChange,
  onDescriptionBlur,
  descriptionSaveStatus,
  onShare,
  onEdit,
  onDelete,
  storedFileCount = 0,
  attachments,
  playlistsList,
  addPlaylistPicker,
  expensesSection,
  className,
}: EventDetailProps) {
  const { t } = useLingui();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteFiles, setDeleteFiles] = useState(false);

  const sameDay = dayjs(event.startDate).isSame(event.endDate, "day");
  const dateLabel = capitalize(dayjs(event.startDate).format("dddd LL"));
  const timeLabel = event.allDay
    ? sameDay
      ? t`All day`
      : `${dayjs(event.startDate).format("LL")} – ${dayjs(event.endDate).format("LL")}`
    : sameDay
      ? `${dayjs(event.startDate).format("LT")} – ${dayjs(event.endDate).format("LT")}`
      : `${dayjs(event.startDate).format("LL, LT")} – ${dayjs(event.endDate).format("LL, LT")}`;

  const organizerName = event.createdByName ?? t`Deleted user`;

  const sidebarItems: SidebarItem[] = [
    {
      label: t`Organizer`,
      value: (
        <div className="flex min-w-0 items-center gap-1.5">
          <Blobatar name={organizerName} blobatar={{ animate: "always" }} />
          <span className="truncate text-[13px] font-medium">{organizerName}</span>
        </div>
      ),
      badge: (
        <>
          <User data-icon="inline-start" />
          {organizerName}
        </>
      ),
    },
    {
      label: t`Date`,
      value: (
        <>
          <div className="text-[13px] font-medium">{dateLabel}</div>
          <div className="text-xs text-muted-foreground">{timeLabel}</div>
        </>
      ),
      badge: (
        <>
          <Timer data-icon="inline-start" />
          {dayjs(event.startDate).format("LLL")}
        </>
      ),
    },
    {
      label: t`Location`,
      value: event.place ? (
        <>
          <div className="text-[13px] font-medium">{event.place.name}</div>
          <div className="text-xs text-muted-foreground">{event.place.address}</div>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${event.place.lat},${event.place.lng}`}
            target="_blank"
            rel="noreferrer"
            className="text-xs"
          >
            {t`Open in Maps`}
          </a>
        </>
      ) : (
        <div className="text-[13px] font-medium">—</div>
      ),
      badge: event.place ? (
        <>
          <MapPin data-icon="inline-start" />
          {event.place.name}
        </>
      ) : undefined,
    },
    {
      label: t`Category`,
      value: (
        <Badge variant="secondary">
          <EventTypeIcon type={event.type} className="size-3.5" data-icon="inline-start" />
          {t(getEventLabel(event.type))}
        </Badge>
      ),
      badge: (
        <>
          <EventTypeIcon type={event.type} className="size-3.5" data-icon="inline-start" />
          {t(getEventLabel(event.type))}
        </>
      ),
    },
  ];

  return (
    <>
      <EntityDetailLayout
        title={event.title}
        actions={
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t`Share`}
              onClick={onShare}
            >
              <Share2 />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={t`Event actions`}
                  />
                }
              >
                <MoreVertical />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onEdit}>{t`Update`}</DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => {
                    setDeleteFiles(false);
                    setDeleteConfirmOpen(true);
                  }}
                >
                  {t`Delete`}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
        sidebarItems={sidebarItems}
        attachments={attachments}
        className={className}
      >
        <div className="flex flex-col gap-2">
          <MarkdownEditor
            markdown={description}
            onChange={onDescriptionChange}
            onBlur={onDescriptionBlur}
            placeholder={t`Add a description…`}
            saveStatus={descriptionSaveStatus}
            className="text-sm leading-relaxed [&_.ProseMirror]:outline-none [&_.ProseMirror_p]:my-1"
          />
        </div>

        {(playlistsList || addPlaylistPicker) && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold">{t`Playlists`}</span>
              {addPlaylistPicker && (
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label={t`Add playlist`}
                      />
                    }
                  >
                    <Plus />
                  </PopoverTrigger>
                  <PopoverContent align="end">{addPlaylistPicker}</PopoverContent>
                </Popover>
              )}
            </div>
            {playlistsList}
          </div>
        )}
        {expensesSection}
      </EntityDetailLayout>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t`Delete event?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {t`This will permanently delete this event. This action cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <DeleteFilesOption
            fileCount={storedFileCount}
            checked={deleteFiles}
            onCheckedChange={setDeleteFiles}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>{t`Cancel`}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setDeleteConfirmOpen(false);
                onDelete({ deleteFiles });
              }}
            >
              {t`Delete`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
