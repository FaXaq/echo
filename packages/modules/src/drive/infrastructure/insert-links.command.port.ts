import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { LinkPlace } from "../domain/index.js";

export type InsertLinksInput = {
  fileIds: string[];
  place: LinkPlace;
  linkedBy: string;
};

export type InsertLinksCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: InsertLinksInput,
) => Promise<void>;

export type InsertLinksCommandPortFactory = () => InsertLinksCommandPort;
