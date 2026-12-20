import { useState, type DragEvent, type ReactNode } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { UploadCloud } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { useFolderUploadMutation, type UploadDestination } from "./folder-upload-context";

export function FolderDropZone({
  getDestination,
  children,
}: {
  getDestination: () => Promise<UploadDestination>;
  children: ReactNode;
}) {
  const { t } = useLingui();
  const [isDragging, setIsDragging] = useState(false);
  const uploadMutation = useFolderUploadMutation();

  const handleDrop = async (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files);
    try {
      const destination = await getDestination();
      files.forEach((file) => uploadMutation.mutate({ ...destination, file }));
    } catch {
      toast.add({ type: "error", title: t`Upload failed` });
    }
  };

  return (
    <div
      className="relative p-6 h-full"
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {children}
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary bg-background/90">
          <UploadCloud className="size-8 text-primary" />
          <p className="text-sm font-medium text-primary">
            <Trans>Drop files to upload</Trans>
          </p>
        </div>
      )}
    </div>
  );
}
