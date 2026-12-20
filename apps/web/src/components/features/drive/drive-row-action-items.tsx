import type { LucideIcon } from "lucide-react";
import { ContextMenuItem } from "@/components/ui/context-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export type RowAction = {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  variant?: "destructive";
};

// One list for the row's dropdown and its context menu, so both always offer the same actions.
export function RowActionItems({
  menu,
  actions,
}: {
  menu: "dropdown" | "context";
  actions: RowAction[];
}) {
  const Item = menu === "context" ? ContextMenuItem : DropdownMenuItem;

  return actions.map(({ icon: Icon, label, onClick, variant }) => (
    <Item
      key={label}
      variant={variant}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <Icon />
      {label}
    </Item>
  ));
}
