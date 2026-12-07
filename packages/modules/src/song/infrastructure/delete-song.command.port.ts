import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { DeletedFile } from "@echo/modules/drive/infrastructure";

export type DeleteSongInput = { id: string; deleteFiles: boolean };

/* Files living in this song are deleted with it when deleteFiles is set, otherwise they move to Drive root */
export type DeleteSongCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteSongInput,
) => Promise<{ deletedFiles: DeletedFile[] } | null>;

export type DeleteSongCommandPortFactory = () => DeleteSongCommandPort;
