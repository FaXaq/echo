import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { DeletedFile } from "@echo/modules/drive/infrastructure";

export type DeleteCalendarEventInput = {
  id: string;
  deleteFiles: boolean;
};

/* Files living in this event are deleted with it when deleteFiles is set, otherwise they move to Drive root */
export type DeleteCalendarEventCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteCalendarEventInput,
) => Promise<{ deletedFiles: DeletedFile[] } | null>;

export type DeleteCalendarEventCommandPortFactory = () => DeleteCalendarEventCommandPort;
