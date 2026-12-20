import type { MessageDescriptor } from "@lingui/core";
import { translateDynamic } from "./dynamic-messages";

type Translate = (descriptor: MessageDescriptor) => string;

// "Songs" and "Events" are stored in English; every other folder name belongs to the user.
export function folderDisplayName(
  t: Translate,
  folder: { name: string; managed: boolean; parentFolderId: string | null },
) {
  return folder.managed && folder.parentFolderId === null
    ? translateDynamic(t, folder.name)
    : folder.name;
}

export function folderDisplayPath(t: Translate, folder: { path: string[]; rootManaged: boolean }) {
  const [root, ...rest] = folder.path;
  return folder.rootManaged && root !== undefined
    ? [translateDynamic(t, root), ...rest]
    : folder.path;
}
