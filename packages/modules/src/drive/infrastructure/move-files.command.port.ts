import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";

export type MoveFilesInput = {
  ids: string[];
  fromFolderId: string | null;
  toFolderId: string | null;
};

export type MoveFilesResult = { filesAtRoot: number };

export type MoveFilesCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: MoveFilesInput,
) => Promise<MoveFilesResult>;

export type MoveFilesCommandPortFactory = () => MoveFilesCommandPort;
