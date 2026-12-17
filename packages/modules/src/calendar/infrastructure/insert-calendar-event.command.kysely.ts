import type { InsertCalendarEventCommandPortFactory } from "./insert-calendar-event.command.port.js";
import { createManagedFolder } from "@echo/modules/drive/infrastructure";
import { eventFolderName, EVENTS_FOLDER_NAME } from "../domain/index.js";
import { makeSelectCalendarEventByIdQuery } from "./common.js";
import { toCalendarEvent } from "./map-calendar-event.js";

export const insertCalendarEventCommandFactory: InsertCalendarEventCommandPortFactory =
  () => async (db, scope, input) => {
    return db.transaction().execute(async (trx) => {
      const folderId = await createManagedFolder(trx, scope, {
        rootName: EVENTS_FOLDER_NAME,
        name: eventFolderName(input),
      });

      const { id } = await trx
        .insertInto("calendar_event")
        .values({
          id: input.id,
          folder_id: folderId,
          title: input.title,
          description: input.description,
          start_date: input.startDate,
          end_date: input.endDate,
          all_day: input.allDay,
          color: input.color,
          type: input.type,
          organization_id: scope.organizationId,
          created_by: input.userId,
          updated_by: input.userId,
          place_name: input.place?.name ?? null,
          place_address: input.place?.address ?? null,
          place_lat: input.place?.lat ?? null,
          place_lng: input.place?.lng ?? null,
        })
        .returning("id")
        .executeTakeFirstOrThrow();

      const row = await makeSelectCalendarEventByIdQuery(trx)(scope, id);

      return toCalendarEvent(row);
    });
  };
