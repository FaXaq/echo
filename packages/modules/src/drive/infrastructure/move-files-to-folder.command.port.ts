import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";

export type MoveFilesToFolderInput = {
  ids: string[];
  folderId: string | null;
};

/* Moves each file's home; its event and song links stay. Returns false unless every file was found */
export type MoveFilesToFolderCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: MoveFilesToFolderInput,
) => Promise<boolean>;

export type MoveFilesToFolderCommandPortFactory = () => MoveFilesToFolderCommandPort;
