import type { KyselyDB } from "@echo/db";
import type { DeletedFile } from "@echo/modules/drive/domain";
import type { OrganizationScope } from "@echo/modules/shared/domain";

export type DeleteSongInput = { id: string };

export type DeleteSongCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteSongInput,
) => Promise<{ deletedFiles: DeletedFile[] } | null>;

export type DeleteSongCommandPortFactory = () => DeleteSongCommandPort;
