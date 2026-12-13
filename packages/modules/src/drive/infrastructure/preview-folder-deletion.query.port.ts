import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";

export type PreviewFolderDeletionQueryInput = { ids: string[] };

// deletedFiles are in no folder outside the deleted ones; keptFiles are also somewhere else.
export type FolderDeletionPreview = {
  subfolders: { id: string; name: string }[];
  deletedFiles: { id: string; filename: string }[];
  keptFiles: { id: string; filename: string }[];
};

export type PreviewFolderDeletionQueryPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: PreviewFolderDeletionQueryInput,
) => Promise<FolderDeletionPreview>;

export type PreviewFolderDeletionQueryPortFactory = () => PreviewFolderDeletionQueryPort;
