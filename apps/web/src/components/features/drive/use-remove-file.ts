import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import type { Place, PlaceLabel } from "@echo/modules/drive/domain";
import { toast } from "@/components/ui/toast";
import { locationKey } from "@/lib/drive-location";
import { filePlacesQueryOptions, useRemoveFilesMutation } from "@/services/resources/drive";

export interface RemoveFileOutcome {
  /* removing a file from its home deletes it; anywhere else it only unlinks it */
  isHome: boolean;
  home: PlaceLabel;
  otherLinks: PlaceLabel[];
}

export interface RemoveManyCounts {
  removedCount: number;
  deletedCount: number;
}

interface RemovableFile {
  id: string;
  filename: string;
  home: Place;
}

export function usePlacePathLabel() {
  const { t } = useLingui();
  return ({ place, path }: PlaceLabel) => {
    if (path.length === 0) return t`Drive`;
    const [first, ...rest] = path;
    const head = place.kind === "event" ? t`Events` : place.kind === "song" ? t`Songs` : first;
    return [head, ...rest].join(" › ");
  };
}

export const isHomeOf = (file: RemovableFile, place: Place) =>
  locationKey(file.home) === locationKey(place);

export function useRemoveFile(place: Place, organizationId: string, placeName: string) {
  const { t } = useLingui();
  const queryClient = useQueryClient();
  const mutation = useRemoveFilesMutation();
  const [pending, setPending] = useState<{ fileId: string; outcome: RemoveFileOutcome } | null>(
    null,
  );
  const [open, setOpen] = useState(false);
  const [bulk, setBulk] = useState<({ files: RemovableFile[] } & RemoveManyCounts) | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const remove = (fileIds: string[]) => mutation.mutateAsync({ fileIds, place, organizationId });

  const request = async (file: RemovableFile) => {
    try {
      const places = await queryClient.fetchQuery({
        ...filePlacesQueryOptions({ fileIds: [file.id], organizationId }),
        staleTime: 0,
      });
      const entry = places[file.id];
      if (!entry) throw new Error("File not found");
      setPending({
        fileId: file.id,
        outcome: {
          isHome: isHomeOf(file, place),
          home: entry.home,
          otherLinks: entry.links.filter((link) => locationKey(link.place) !== locationKey(place)),
        },
      });
      setOpen(true);
    } catch {
      toast.add({ title: t`Couldn't check where this file is`, type: "error" });
    }
  };

  const confirm = async () => {
    if (!pending) return;
    try {
      await remove([pending.fileId]);
      toast.add({
        title: pending.outcome.isHome ? t`File deleted` : t`Removed from ${placeName}`,
        type: "success",
      });
    } catch {
      toast.add({ title: t`Couldn't remove file`, type: "error" });
    }
  };

  const requestMany = (files: RemovableFile[]) => {
    const deletedCount = files.filter((file) => isHomeOf(file, place)).length;
    setBulk({ files, deletedCount, removedCount: files.length - deletedCount });
    setBulkOpen(true);
  };

  const confirmMany = async () => {
    if (!bulk) return;
    const result = await remove(bulk.files.map((file) => file.id)).catch(() => null);
    const removedFileIds = result?.removedFileIds ?? [];
    const failedNames = bulk.files
      .filter((file) => !removedFileIds.includes(file.id))
      .map((file) => file.filename);
    const deletedCount = result?.deletedFileIds.length ?? 0;
    const removedCount = removedFileIds.length - deletedCount;

    if (failedNames.length === 0) {
      toast.add({ title: describeManyOutcome({ removedCount, deletedCount }), type: "success" });
    } else {
      toast.add({
        title: t`${removedFileIds.length} of ${bulk.files.length} removed — failed: ${failedNames.join(", ")}`,
        type: "error",
      });
    }
  };

  return {
    request,
    requestMany,
    dialogProps: {
      open,
      outcome: pending?.outcome ?? null,
      placeName,
      onOpenChange: setOpen,
      onConfirm: confirm,
    },
    bulkDialogProps: {
      open: bulkOpen,
      counts: bulk,
      onOpenChange: setBulkOpen,
      onConfirm: confirmMany,
    },
  };
}

function describeManyOutcome({ removedCount, deletedCount }: RemoveManyCounts) {
  const parts = [];
  if (removedCount > 0) {
    parts.push(
      plural(removedCount, { one: "# file removed from here", other: "# files removed from here" }),
    );
  }
  if (deletedCount > 0) {
    parts.push(
      plural(deletedCount, {
        one: "# file permanently deleted",
        other: "# files permanently deleted",
      }),
    );
  }
  return parts.join(", ");
}
