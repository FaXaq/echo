import type { KyselyDB } from "@echo/db";
import type { FileRecord } from "../domain/index.js";

/**
 * Unscoped by design: backs the CLI cleanup of abandoned uploads across every
 * organization and is never reachable from a request path (see ADR-0002/0003).
 */
export type FindStalePendingFilesQueryPort = (
  db: KyselyDB,
  input: { createdBefore: Date },
) => Promise<FileRecord[]>;

export type FindStalePendingFilesQueryPortFactory = () => FindStalePendingFilesQueryPort;
