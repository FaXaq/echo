import type { KyselyDB } from "@echo/db";
import type { DeletedFile } from "@echo/modules/drive/domain";
import type { OrganizationScope } from "@echo/modules/shared/domain";

export type DeleteCalendarEventInput = { id: string };

export type DeleteCalendarEventCommandPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: DeleteCalendarEventInput,
) => Promise<{ deletedFiles: DeletedFile[] } | null>;

export type DeleteCalendarEventCommandPortFactory = () => DeleteCalendarEventCommandPort;
