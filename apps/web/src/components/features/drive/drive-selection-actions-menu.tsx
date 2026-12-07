import { useLingui } from "@lingui/react/macro";
import { CalendarPlus, Download, MoreVertical, Trash } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function SelectionActionsMenu({
  downloadDisabledReason,
  onDownload,
  deleteDisabledReason,
  onDelete,
  assignDisabledReason,
  onAssignToEvent,
  onClear,
}: {
  downloadDisabledReason: string | null;
  onDownload: () => void;
  deleteDisabledReason: string | null;
  onDelete: () => void;
  assignDisabledReason: string | null;
  onAssignToEvent: () => void;
  onClear: () => void;
}) {
  const { t } = useLingui();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t`Selection actions`}
          />
        }
      >
        <MoreVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {downloadDisabledReason ? (
          <Tooltip>
            <TooltipTrigger
              render={<DropdownMenuItem aria-disabled className="cursor-not-allowed opacity-50" />}
            >
              <Download />
              {t`Download`}
            </TooltipTrigger>
            <TooltipContent>{downloadDisabledReason}</TooltipContent>
          </Tooltip>
        ) : (
          <DropdownMenuItem onClick={onDownload}>
            <Download />
            {t`Download`}
          </DropdownMenuItem>
        )}
        {assignDisabledReason ? (
          <Tooltip>
            <TooltipTrigger
              render={<DropdownMenuItem aria-disabled className="cursor-not-allowed opacity-50" />}
            >
              <CalendarPlus />
              {t`Assign to event`}
            </TooltipTrigger>
            <TooltipContent>{assignDisabledReason}</TooltipContent>
          </Tooltip>
        ) : (
          <DropdownMenuItem onClick={onAssignToEvent}>
            <CalendarPlus />
            {t`Assign to event`}
          </DropdownMenuItem>
        )}
        {deleteDisabledReason ? (
          <Tooltip>
            <TooltipTrigger
              render={<DropdownMenuItem aria-disabled className="cursor-not-allowed opacity-50" />}
            >
              <Trash />
              {t`Delete`}
            </TooltipTrigger>
            <TooltipContent>{deleteDisabledReason}</TooltipContent>
          </Tooltip>
        ) : (
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash />
            {t`Delete`}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onClear}>{t`Clear selection`}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
