import { useEffect, useRef, useState } from "react";
import { useLingui } from "@lingui/react/macro";
import { tinykeys } from "tinykeys";
import {
  useMoveFilesMutation,
  useMoveFolderMutation,
  type Folder,
  type OrganizationFile,
} from "@/services/resources/drive";
import { toast } from "@/components/ui/toast";
import {
  parseSelectionKey,
  readDragData,
  selectionKey,
  type DragEndEventPayload,
  type DragStartEventPayload,
  type DriveItemKind,
  type SelectionKey,
} from "./drive-item-utils";

export function useDriveSelection({
  organizationId,
  folderId,
  rows,
  visibleFolders,
  visibleFiles,
}: {
  organizationId: string;
  folderId: string | null;
  rows: { kind: DriveItemKind; id: string }[];
  visibleFolders: Folder[];
  visibleFiles: OrganizationFile[];
}) {
  const { t } = useLingui();
  const [selectedKeys, setSelectedKeys] = useState<Set<SelectionKey>>(new Set());
  const selectionAnchorRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedKeys(new Set());
    selectionAnchorRef.current = null;
  }, [folderId]);

  useEffect(() => {
    return tinykeys(window, {
      Escape: () => {
        setSelectedKeys(new Set());
        selectionAnchorRef.current = null;
      },
    });
  }, []);

  const moveFolderMutation = useMoveFolderMutation();
  const moveFilesMutation = useMoveFilesMutation();

  const toggleSelection = (kind: DriveItemKind, id: string, options: { shiftKey?: boolean }) => {
    const key = selectionKey(kind, id);
    const index = rows.findIndex((row) => row.kind === kind && row.id === id);

    setSelectedKeys((prev) => {
      if (options.shiftKey && selectionAnchorRef.current !== null) {
        const start = Math.min(selectionAnchorRef.current, index);
        const end = Math.max(selectionAnchorRef.current, index);
        const next = new Set(prev);
        for (let i = start; i <= end; i++) {
          next.add(selectionKey(rows[i].kind, rows[i].id));
        }
        return next;
      }
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

    if (!options.shiftKey) selectionAnchorRef.current = index;
  };

  const replaceSelection = (kind: DriveItemKind, id: string) => {
    selectionAnchorRef.current = rows.findIndex((row) => row.kind === kind && row.id === id);
    setSelectedKeys(new Set([selectionKey(kind, id)]));
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
    selectionAnchorRef.current = null;
  };

  const handleDragStart = (event: DragStartEventPayload) => {
    const source = readDragData(event.operation.source?.data);
    if (!source) return;
    if (!selectedKeys.has(selectionKey(source.kind, source.id))) {
      replaceSelection(source.kind, source.id);
    }
  };

  const handleDragEnd = (event: DragEndEventPayload) => {
    const source = readDragData(event.operation.source?.data);
    const target = readDragData(event.operation.target?.data);
    if (!source || !target || target.kind !== "folder") return;

    const sourceKey = selectionKey(source.kind, source.id);
    const movingKeys = selectedKeys.has(sourceKey) ? Array.from(selectedKeys) : [sourceKey];
    const movingItems = movingKeys
      .map((key) => ({ ...parseSelectionKey(key), key }))
      .filter((item) => !(item.kind === "folder" && item.id === target.id));

    if (movingItems.length === 0) return;

    const files = movingItems.filter((item) => item.kind === "file");
    const folders = movingItems.filter((item) => item.kind === "folder");
    const moves: { items: typeof movingItems; result: Promise<unknown> }[] = folders.map(
      (folder) => ({
        items: [folder],
        result: moveFolderMutation.mutateAsync({
          id: folder.id,
          organizationId,
          parentFolderId: target.id,
        }),
      }),
    );
    if (files.length > 0) {
      moves.push({
        items: files,
        result: moveFilesMutation.mutateAsync({
          ids: files.map((file) => file.id),
          fromFolderId: folderId,
          toFolderId: target.id,
          organizationId,
        }),
      });
    }

    void Promise.allSettled(moves.map((move) => move.result)).then((results) => {
      const isMoved = (_: unknown, index: number) => results[index].status === "fulfilled";
      const moved = moves.filter(isMoved).flatMap((move) => move.items);
      const failedNames = moves
        .filter((move, index) => !isMoved(move, index))
        .flatMap((move) => move.items)
        .map((item) =>
          item.kind === "file"
            ? visibleFiles.find((file) => file.id === item.id)?.filename
            : visibleFolders.find((folder) => folder.id === item.id)?.name,
        );

      setSelectedKeys((prev) => {
        const next = new Set(prev);
        moved.forEach((item) => next.delete(item.key));
        return next;
      });

      if (failedNames.length > 0) {
        toast.add({
          title: t`${moved.length} of ${movingItems.length} moved — failed: ${failedNames.join(", ")}`,
          type: "error",
        });
      } else if (moved.length > 1) {
        toast.add({ title: t`${moved.length} items moved`, type: "success" });
      }
    });
  };

  return {
    selectedKeys,
    setSelectedKeys,
    toggleSelection,
    replaceSelection,
    clearSelection,
    handleDragStart,
    handleDragEnd,
  };
}
