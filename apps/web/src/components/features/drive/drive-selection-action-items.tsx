import type { ReactNode } from "react";
import { Trans } from "@lingui/react/macro";
import { Copy, Download, FolderMinus, FolderPlus, Trash } from "lucide-react";
import { ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type SelectionActions = {
  downloadDisabledReason: string | null;
  onDownload: () => void;
  /** Set when the selection holds folders, which the actions below don't take. */
  filesOnlyReason: string | null;
  onCopy: () => void;
  onAddToFolder: () => void;
  onRemoveFromFolder?: () => void;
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
        actions.downloadDisabledReason,
        actions.onDownload,
        <>
          <Download />
          <Trans>Download</Trans>
        </>,
      )}
      {action(
        actions.filesOnlyReason,
        actions.onCopy,
        <>
          <Copy />
          <Trans>Copy</Trans>
        </>,
      )}
      {action(
        actions.filesOnlyReason,
        actions.onAddToFolder,
        <>
          <FolderPlus />
          <Trans>Add to a folder</Trans>
        </>,
      )}
      {actions.onRemoveFromFolder &&
        action(
          actions.filesOnlyReason,
          actions.onRemoveFromFolder,
          <>
            <FolderMinus />
            <Trans>Remove from folder</Trans>
          </>,
        )}
      {action(
        actions.deleteDisabledReason,
        actions.onDelete,
        <>
          <Trash />
          <Trans>Delete</Trans>
        </>,
        "destructive",
      )}
      <Separator />
      <Item onClick={actions.onClear}>
        <Trans>Clear selection</Trans>
      </Item>
    </>
  );
}
