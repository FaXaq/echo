import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { FolderPath } from "../domain/index.js";

export type ListFoldersOfFilesQueryInput = { ids: string[] };

export type FileFolder = FolderPath & { id: string };

export type ListFoldersOfFilesQueryPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: ListFoldersOfFilesQueryInput,
) => Promise<FileFolder[]>;

export type ListFoldersOfFilesQueryPortFactory = () => ListFoldersOfFilesQueryPort;
