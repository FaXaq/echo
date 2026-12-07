import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { FileRecord } from "../domain/index.js";

export type DeleteFilesInput = { fileIds: string[] };

export type DeletedFile = Pick<FileRecord, "id" | "s3Key" | "mimeType">;

/* Deletes the rows only; their storage objects go through deleteFileObjects */
export type DeleteFilesCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteFilesInput,
) => Promise<DeletedFile[]>;

export type DeleteFilesCommandPortFactory = () => DeleteFilesCommandPort;
