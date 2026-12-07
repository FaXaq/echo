import { Plural, Trans, useLingui } from "@lingui/react/macro";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { locationKey } from "@/lib/drive-location";
import {
  type RemoveFileOutcome,
  type RemoveManyCounts,
  usePlacePathLabel,
} from "./use-remove-file";

export function RemoveFileDialog({
  open,
  outcome,
  placeName,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  outcome: RemoveFileOutcome | null;
  placeName: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
}) {
  const { t } = useLingui();
  const pathLabel = usePlacePathLabel();
  const isHome = outcome?.isHome ?? false;
  const otherLinks = outcome?.otherLinks ?? [];
  const homeLabel = outcome ? pathLabel(outcome.home) : "";

  return (
    <ConfirmDialog
      open={open && outcome !== null}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={isHome ? t`Permanently delete this file?` : t`Remove from ${placeName}?`}
      description={
        isHome ? (
          <>
            <Trans>This action cannot be undone.</Trans>
            {otherLinks.length > 0 && (
              <>
                {" "}
                <Trans>The file will also disappear from:</Trans>
                <ul className="mt-2 list-disc pl-5">
                  {otherLinks.map((entry) => (
                    <li key={locationKey(entry.place)}>{pathLabel(entry)}</li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : (
          <Trans>Only the link is removed. The file stays in {homeLabel}.</Trans>
        )
      }
      confirmLabel={isHome ? t`Permanently delete` : t`Remove`}
      onConfirm={onConfirm}
    />
  );
}

export function RemoveManyFilesDialog({
  open,
  counts,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  counts: RemoveManyCounts | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
}) {
  const { t } = useLingui();
  const removedCount = counts?.removedCount ?? 0;
  const deletedCount = counts?.deletedCount ?? 0;
  const total = removedCount + deletedCount;

  return (
    <ConfirmDialog
      open={open && counts !== null}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={
        removedCount === 0 ? (
          <Plural
            value={total}
            one="Permanently delete # file?"
            other="Permanently delete # files?"
          />
        ) : (
          <Plural value={total} one="Remove # file?" other="Remove # files?" />
        )
      }
      description={
        <>
          {removedCount > 0 && (
            <p>
              <Plural
                value={removedCount}
                one="# shortcut will be removed from here; the file stays in its own place"
                other="# shortcuts will be removed from here; the files stay in their own place"
              />
            </p>
          )}
          {deletedCount > 0 && (
            <p>
              <Plural
                value={deletedCount}
                one="# file will be permanently deleted"
                other="# files will be permanently deleted"
              />
              {". "}
              <Trans>This action cannot be undone.</Trans>
            </p>
          )}
        </>
      }
      confirmLabel={removedCount === 0 ? t`Permanently delete` : t`Remove`}
      onConfirm={onConfirm}
    />
  );
}
