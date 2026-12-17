import { useLingui } from "@lingui/react/macro";
import { RowActionItems, type RowAction } from "./drive-row-action-items";
import { SelectionActionItems, type SelectionActions } from "./drive-selection-action-items";
import { useDraggable } from "@dnd-kit/react";
import {
  Copy,
  Download,
  FolderMinus,
  FolderPlus,
  Info,
  MoreVertical,
  Pen,
  Trash,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatSize } from "@/lib/file";
import { getInitials } from "@/lib/remeda";
import type { OrganizationFile } from "@/services/resources/drive";
import { type DragData, KIND_ICON, formatDate } from "./drive-item-utils";

export function FileRow({
  file,
  selected,
  selectionCount,
  onToggleSelect,
  onContextMenuTrigger,
  onRename,
  onCopy,
  onAddToFolder,
  onRemoveFromFolder,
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
  onToggleSelect: (event: React.MouseEvent) => void;
  onContextMenuTrigger: () => void;
  onRename: () => void;
  onCopy: () => void;
  onAddToFolder: () => void;
  /** Absent at the root of the Drive, where a file is in no folder. */
  onRemoveFromFolder?: () => void;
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
  const actions: RowAction[] = [
    { icon: Download, label: t`Download`, onClick: onDownload },
    { icon: Pen, label: t`Rename`, onClick: onRename },
    { icon: Copy, label: t`Copy`, onClick: onCopy },
    { icon: FolderPlus, label: t`Add to a folder`, onClick: onAddToFolder },
    { icon: Info, label: t`Details`, onClick: onShowDetails },
    ...(onRemoveFromFolder
      ? [{ icon: FolderMinus, label: t`Remove from folder`, onClick: onRemoveFromFolder }]
      : []),
    { icon: Trash, label: t`Delete`, onClick: onDelete, variant: "destructive" },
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
            <DropdownMenuContent align="end" className="w-max">
              <RowActionItems menu="dropdown" actions={actions} />
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </ContextMenuTrigger>
      <ContextMenuContent>
        {isBulkSelected ? (
          <SelectionActionItems menu="context" actions={selectionActions} />
        ) : (
          <RowActionItems menu="context" actions={actions} />
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
