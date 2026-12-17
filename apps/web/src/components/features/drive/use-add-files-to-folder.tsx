import { Plural, useLingui } from "@lingui/react/macro";
import { toast } from "@/components/ui/toast";
import { useAddFilesToFolderMutation } from "@/services/resources/drive";

export function useAddFilesToFolder({ organizationId }: { organizationId: string }) {
  const { t } = useLingui();
  const { mutateAsync } = useAddFilesToFolderMutation();

  return async (ids: string[], folder: { id: string; name: string }) => {
    try {
      await mutateAsync({ ids, folderId: folder.id, organizationId });
      toast.add({
        type: "success",
        title: <Plural value={ids.length} one="File added" other="# files added" />,
        description: folder.name,
      });
      return true;
    } catch {
      toast.add({ type: "error", title: t`Couldn't add to the folder` });
      return false;
    }
  };
}
