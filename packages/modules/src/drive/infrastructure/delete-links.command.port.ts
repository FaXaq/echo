import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { LinkPlace } from "../domain/index.js";

export type DeleteLinksInput = { fileIds: string[]; place: LinkPlace };

/* Never unlinks a file from its own home; returns the ids actually unlinked */
export type DeleteLinksCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteLinksInput,
) => Promise<string[]>;

export type DeleteLinksCommandPortFactory = () => DeleteLinksCommandPort;
