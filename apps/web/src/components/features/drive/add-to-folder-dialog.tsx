import { useEffect, useState } from "react";
import { Plural, useLingui } from "@lingui/react/macro";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DriveSearchCombobox } from "./drive-search-combobox";
import { useAddFilesToFolder } from "./use-add-files-to-folder";

export function AddToFolderDialog({
  files: requestedFiles,
  organizationId,
  onOpenChange,
  onAdded,
}: {
  files: { id: string; filename: string }[];
  organizationId: string;
  onOpenChange: (open: boolean) => void;
  onAdded?: () => void;
}) {
  const { t } = useLingui();
  const addFilesToFolder = useAddFilesToFolder({ organizationId });

  const [files, setFiles] = useState(requestedFiles);
  useEffect(() => {
    if (requestedFiles.length > 0) setFiles(requestedFiles);
  }, [requestedFiles]);

  return (
    <Dialog open={requestedFiles.length > 0} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {files.length === 1 ? (
              t`Add ${files[0].filename} to a folder`
            ) : (
              <Plural
                value={files.length}
                one="Add # file to a folder"
                other="Add # files to a folder"
              />
            )}
          </DialogTitle>
        </DialogHeader>
        <DriveSearchCombobox
          organizationId={organizationId}
          placeholder={t`Search for a folder`}
          className="w-full"
          onSelectFolder={async (folder) => {
            const ids = files.map((file) => file.id);
            if (!(await addFilesToFolder(ids, folder))) return;
            onOpenChange(false);
            onAdded?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
