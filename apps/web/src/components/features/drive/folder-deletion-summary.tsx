import { Plural, Trans } from "@lingui/react/macro";
import { Skeleton } from "@/components/ui/skeleton";
import type { FolderDeletionPreview } from "@/services/resources/drive";
import { NameList } from "./name-list";

export function FolderDeletionSummary({
  preview,
  isError,
}: {
  preview: FolderDeletionPreview | undefined;
  isError: boolean;
}) {
  if (isError)
    return (
      <p role="alert" className="m-0 text-sm text-destructive">
        <Trans>Couldn't check the files in this folder. Close and try again.</Trans>
      </p>
    );
  if (!preview) return <Skeleton className="h-10 w-full" />;

  const { subfolders, deletedFiles, keptFiles } = preview;
  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm">
      <NameList
        title={
          <Plural
            value={subfolders.length}
            one="# subfolder will be deleted:"
            other="# subfolders will be deleted:"
          />
        }
        items={subfolders.map((folder) => [folder.id, folder.name])}
      />
      {deletedFiles.length === 0 && (
        <p className="m-0 font-medium">
          <Trans>No files will be deleted.</Trans>
        </p>
      )}
      <NameList
        title={
          <Plural
            value={deletedFiles.length}
            one="# file will be permanently deleted:"
            other="# files will be permanently deleted:"
          />
        }
        items={deletedFiles.map((file) => [file.id, file.filename])}
      />
      <NameList
        title={
          <Plural
            value={keptFiles.length}
            one="# file will be kept, because it's also in another folder:"
            other="# files will be kept, because they're also in other folders:"
          />
        }
        items={keptFiles.map((file) => [file.id, file.filename])}
      />
    </div>
  );
}
