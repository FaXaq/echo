import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { FileRecord } from "../domain/index.js";

export type FindFolderTreeFilesQueryInput = {
  folderIds: string[];
};

// folderPath is relative to the selection: the selected folder's own name, then its subfolders.
export type FolderTreeFile = { folderPath: string; file: FileRecord };

export type FindFolderTreeFilesQueryPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: FindFolderTreeFilesQueryInput,
) => Promise<FolderTreeFile[]>;

export type FindFolderTreeFilesQueryPortFactory = () => FindFolderTreeFilesQueryPort;
