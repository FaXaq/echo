import { useState, type ReactNode } from "react";
import { useLingui } from "@lingui/react/macro";
import { toast } from "@/components/ui/toast";

export function useDrivePendingDeletes() {
  const { t } = useLingui();
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(new Set());

  const clearPendingDelete = (ids: string[]) => {
    setPendingDeleteIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  };

  const scheduleDelete = (ids: string[], title: ReactNode, commit: () => void) => {
    setPendingDeleteIds((prev) => new Set([...prev, ...ids]));
    let undone = false;
    const toastId = toast.add({
      title,
      type: "success",
      actionProps: {
        children: t`Undo`,
        onClick: () => {
          undone = true;
          clearPendingDelete(ids);
          toast.close(toastId);
        },
      },
      onRemove: () => {
        if (!undone) commit();
      },
    });
  };

  return { pendingDeleteIds, scheduleDelete, clearPendingDelete };
}
