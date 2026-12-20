import { Plural, useLingui } from "@lingui/react/macro";
import { toast } from "@/components/ui/toast";
import { useRemoveFilesFromFolderMutation } from "@/services/resources/drive";

export function useRemoveFilesFromFolder({ organizationId }: { organizationId: string }) {
  const { t } = useLingui();
  const { mutateAsync } = useRemoveFilesFromFolderMutation();

  return async (ids: string[], folderId: string) => {
    try {
      const { filesAtRoot } = await mutateAsync({ ids, folderId, organizationId });
      toast.add({
        type: "success",
        title: <Plural value={ids.length} one="File removed" other="# files removed" />,
        description: filesAtRoot > 0 && (
          <Plural
            value={filesAtRoot}
            one="# file isn't in a folder anymore. It's now at the root of the Drive."
            other="# files aren't in a folder anymore. They're now at the root of the Drive."
          />
        ),
      });
    } catch {
      toast.add({ type: "error", title: t`Couldn't remove from the folder` });
    }
  };
}
