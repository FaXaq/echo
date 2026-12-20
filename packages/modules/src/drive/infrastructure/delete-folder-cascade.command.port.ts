import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { DeletedFile } from "../domain/index.js";

export type DeleteFolderCascadeInput = {
  id: string;
};

export type DeleteFolderCascadeResult = { deletedFiles: DeletedFile[] };

export type DeleteFolderCascadeCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteFolderCascadeInput,
) => Promise<DeleteFolderCascadeResult | null>;

export type DeleteFolderCascadeCommandPortFactory = () => DeleteFolderCascadeCommandPort;
