import type { UpdateCalendarEventCommandPortFactory } from "./update-calendar-event.command.port.js";
import { renameManagedFolder } from "@echo/modules/drive/infrastructure";
import { eventFolderName } from "../domain/index.js";
import { makeSelectCalendarEventByIdQuery } from "./common.js";
import { toCalendarEvent } from "./map-calendar-event.js";

export const updateCalendarEventCommandFactory: UpdateCalendarEventCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const event = await trx
        .selectFrom("calendar_event")
        .select(["title", "start_date", "folder_id"])
        .where("id", "=", input.id)
        .where("organization_id", "=", scope.organizationId)
        .forNoKeyUpdate()
        .executeTakeFirst();
      if (!event) return null;

      await trx
        .updateTable("calendar_event")
        .set({
          title: input.title,
          description: input.description,
          start_date: input.startDate,
          end_date: input.endDate,
          all_day: input.allDay,
          color: input.color,
          type: input.type,
          updated_by: input.userId,
          updated_at: new Date(),
          place_name: input.place?.name ?? null,
          place_address: input.place?.address ?? null,
          place_lat: input.place?.lat ?? null,
          place_lng: input.place?.lng ?? null,
        })
        .where("id", "=", input.id)
        .execute();

      if (input.title !== event.title || input.startDate.getTime() !== event.start_date.getTime()) {
        await renameManagedFolder(trx, scope, {
          id: event.folder_id,
          name: eventFolderName(input),
        });
      }

      const row = await makeSelectCalendarEventByIdQuery(trx)(scope, input.id);

      return toCalendarEvent(row);
    });
  };
