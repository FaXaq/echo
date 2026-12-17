import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";

export type AddFilesToFolderInput = {
  ids: string[];
  folderId: string;
};

export type AddFilesToFolderCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: AddFilesToFolderInput,
) => Promise<void>;

export type AddFilesToFolderCommandPortFactory = () => AddFilesToFolderCommandPort;
