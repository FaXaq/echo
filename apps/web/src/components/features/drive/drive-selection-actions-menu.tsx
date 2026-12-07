import { useLingui } from "@lingui/react/macro";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SelectionActionItems, type SelectionActions } from "./drive-selection-action-items";

export function SelectionActionsMenu({ actions }: { actions: SelectionActions }) {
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
      <DropdownMenuContent align="end" className="w-max max-w-52">
        <SelectionActionItems menu="dropdown" actions={actions} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
