import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { FileRecord, FolderPath, FolderRecord } from "../domain/index.js";

export type SearchDriveQueryInput = { query: string };

export type SearchDriveResult = {
  // path leads to the folder's parent, or to the folder the file is in.
  folders: (FolderRecord & FolderPath)[];
  // One entry per folder a file is in.
  files: (FileRecord & FolderPath & { folderId: string | null })[];
};

export type SearchDriveQueryPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: SearchDriveQueryInput,
) => Promise<SearchDriveResult>;

export type SearchDriveQueryPortFactory = () => SearchDriveQueryPort;
