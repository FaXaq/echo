import type { ReactNode } from "react";
import { useLingui } from "@lingui/react/macro";
import { CalendarPlus, Copy, Download, Trash } from "lucide-react";
import { ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type SelectionActions = {
  copyDisabledReason: string | null;
  onCopy: () => void;
  downloadDisabledReason: string | null;
  onDownload: () => void;
  assignDisabledReason: string | null;
  onAssignToEvent: () => void;
  deleteDisabledReason: string | null;
  onDelete: () => void;
  onClear: () => void;
};

// One list for the toolbar dropdown and the row context menu, so both always offer the same actions.
export function SelectionActionItems({
  menu,
  actions,
}: {
  menu: "dropdown" | "context";
  actions: SelectionActions;
}) {
  const { t } = useLingui();
  const Item = menu === "context" ? ContextMenuItem : DropdownMenuItem;
  const Separator = menu === "context" ? ContextMenuSeparator : DropdownMenuSeparator;

  const action = (
    disabledReason: string | null,
    onClick: () => void,
    children: ReactNode,
    variant: "default" | "destructive" = "default",
  ) =>
    disabledReason ? (
      <Tooltip>
        <TooltipTrigger render={<Item aria-disabled className="cursor-not-allowed opacity-50" />}>
          {children}
        </TooltipTrigger>
        <TooltipContent>{disabledReason}</TooltipContent>
      </Tooltip>
    ) : (
      <Item variant={variant} onClick={onClick}>
        {children}
      </Item>
    );

  return (
    <>
      {action(
        actions.copyDisabledReason,
        actions.onCopy,
        <>
          <Copy />
          {t`Copy`}
        </>,
      )}
      {action(
        actions.downloadDisabledReason,
        actions.onDownload,
        <>
          <Download />
          {t`Download`}
        </>,
      )}
      {action(
        actions.assignDisabledReason,
        actions.onAssignToEvent,
        <>
          <CalendarPlus />
          {t`Assign to event`}
        </>,
      )}
      {action(
        actions.deleteDisabledReason,
        actions.onDelete,
        <>
          <Trash />
          {t`Delete`}
        </>,
        "destructive",
      )}
      <Separator />
      <Item onClick={actions.onClear}>{t`Clear selection`}</Item>
    </>
  );
}
