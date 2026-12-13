import { useLingui } from "@lingui/react/macro";
import { SelectionActionItems, type SelectionActions } from "./drive-selection-action-items";
import { useDraggable } from "@dnd-kit/react";
import {
  CalendarPlus,
  Download,
  FolderOpen,
  Info,
  Link2,
  ListMusic,
  MoreVertical,
  Pen,
  Trash,
  Unlink,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatSize } from "@/lib/file";
import { getInitials } from "@/lib/remeda";
import type { OrganizationFile } from "@/services/resources/drive";
import { type DragData, KIND_ICON, formatDate } from "./drive-item-utils";

export function FileRow({
  file,
  selected,
  selectionCount,
  isShortcut,
  removeLabel,
  onOpenLocation,
  onToggleSelect,
  onContextMenuTrigger,
  onRename,
  onLinkToEvent,
  onLinkToSong,
  onShowDetails,
  onDelete,
  onDownload,
  onPlay,
  onOpen,
  selectionActions,
}: {
  file: OrganizationFile;
  selected: boolean;
  selectionCount: number;
  /* the file lives elsewhere and only appears here through an event or song link */
  isShortcut: boolean;
  removeLabel: string;
  onOpenLocation: () => void;
  onToggleSelect: (event: React.MouseEvent) => void;
  onContextMenuTrigger: () => void;
  onRename: () => void;
  onLinkToEvent: () => void;
  onLinkToSong: () => void;
  onShowDetails: () => void;
  onDelete: () => void;
  onDownload: () => void;
  onPlay?: () => void;
  onOpen?: () => void;
  selectionActions: SelectionActions;
}) {
  const { t } = useLingui();
  const Icon = KIND_ICON[file.kind];
  const { isDragging, ref } = useDraggable<DragData>({
    id: `file:${file.id}`,
    data: { kind: "file", id: file.id },
  });
  const showDragBadge = isDragging && selected && selectionCount > 1;
  const isBulkSelected = selected && selectionCount > 1;
  const actions: FileAction[] = [
    { icon: <Download />, label: t`Download`, onClick: onDownload },
    { icon: <Pen />, label: t`Rename`, onClick: onRename },
    ...(isShortcut
      ? [{ icon: <FolderOpen />, label: t`Show file location`, onClick: onOpenLocation }]
      : []),
    { icon: <CalendarPlus />, label: t`Link to an event`, onClick: onLinkToEvent },
    { icon: <ListMusic />, label: t`Link to a song`, onClick: onLinkToSong },
    { icon: <Info />, label: t`Details`, onClick: onShowDetails },
    {
      icon: isShortcut ? <Unlink /> : <Trash />,
      label: removeLabel,
      onClick: onDelete,
      destructive: true,
    },
  ];

  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <TableRow
            ref={ref}
            data-dragging={isDragging}
            data-state={selected ? "selected" : undefined}
            onClick={(event) => {
              if (event.shiftKey || event.metaKey || event.ctrlKey) {
                onToggleSelect(event);
              } else if (file.kind === "audio" && onPlay) {
                onPlay();
              } else if (onOpen) {
                onOpen();
              }
            }}
            onContextMenu={onContextMenuTrigger}
            className="group/row data-[dragging=true]:opacity-50"
          />
        }
      >
        <TableCell
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelect(event);
          }}
        >
          <Checkbox
            checked={selected}
            aria-label={t`Select ${file.filename}`}
            className="pointer-events-none"
          />
        </TableCell>
        <TableCell>
          <div className="relative flex items-center gap-2.5">
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            <span className="font-medium">{file.filename}</span>
            {isShortcut && (
              <Tooltip>
                <TooltipTrigger
                  render={<Link2 className="size-3.5 shrink-0 text-muted-foreground" />}
                />
                <TooltipContent>{t`Shortcut — this file lives in another place`}</TooltipContent>
              </Tooltip>
            )}
            {showDragBadge && (
              <span className="absolute -top-2 -left-2 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground shadow">
                {selectionCount}
              </span>
            )}
          </div>
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-2">
            <Avatar size="sm">
              <AvatarFallback className="text-[10px]">
                {getInitials(file.uploadedByName)}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm">{file.uploadedByName ?? t`Deleted user`}</span>
          </div>
        </TableCell>
        <TableCell className="text-muted-foreground">{formatDate(file.updatedAt)}</TableCell>
        <TableCell className="text-muted-foreground">{formatSize(file.sizeBytes)}</TableCell>
        <TableCell>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="opacity-0 group-hover/row:opacity-100"
                  aria-label={t`Actions for ${file.filename}`}
                  onClick={(event) => event.stopPropagation()}
                />
              }
            >
              <MoreVertical />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <FileActionItems menu="dropdown" actions={actions} />
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </ContextMenuTrigger>
      <ContextMenuContent>
        {isBulkSelected ? (
          <SelectionActionItems menu="context" actions={selectionActions} />
        ) : (
          <FileActionItems menu="context" actions={actions} />
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}

type FileAction = {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  destructive?: boolean;
};

function FileActionItems({
  menu,
  actions,
}: {
  menu: "dropdown" | "context";
  actions: FileAction[];
}) {
  const Item = menu === "context" ? ContextMenuItem : DropdownMenuItem;
  return actions.map((action) => (
    <Item
      key={action.label}
      variant={action.destructive ? "destructive" : "default"}
      onClick={(event) => {
        event.stopPropagation();
        action.onClick();
      }}
    >
      {action.icon}
      {action.label}
    </Item>
  ));
}
