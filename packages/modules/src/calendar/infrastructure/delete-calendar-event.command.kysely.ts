import { deleteManagedFolder } from "@echo/modules/drive/infrastructure";
import type { DeleteCalendarEventCommandPortFactory } from "./delete-calendar-event.command.port.js";

export const deleteCalendarEventCommandFactory: DeleteCalendarEventCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const event = await trx
        .deleteFrom("calendar_event")
        .where("id", "=", input.id)
        .where("organization_id", "=", scope.organizationId)
        .returning("folder_id")
        .executeTakeFirst();
      if (!event) return null;

      return {
        deletedFiles: await deleteManagedFolder(trx, scope, { id: event.folder_id }),
      };
    });
  };
