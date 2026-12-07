import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { DeletedFile } from "./delete-files.command.port.js";

export type DeleteFolderCascadeInput = {
  id: string;
};

/* Deletes the folder, its subfolders and every file living in them */
export type DeleteFolderCascadeCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteFolderCascadeInput,
) => Promise<{ files: DeletedFile[] } | null>;

export type DeleteFolderCascadeCommandPortFactory = () => DeleteFolderCascadeCommandPort;
