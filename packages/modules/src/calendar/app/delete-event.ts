import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import { deleteFileObjects } from "@echo/modules/drive/app";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { DeleteCalendarEventCommandPort } from "../infrastructure/delete-calendar-event.command.port.js";

export async function deleteEvent(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    deleteCalendarEventCommand: DeleteCalendarEventCommandPort;
    s3Storage: S3StoragePort;
  },
  input: { id: string; scope: OrganizationScope },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { calendarEvent: ["delete"], drive: ["delete"] },
  });
  if (!success) throw forbidden({ entity: "CalendarEvent", action: "delete" });

  const result = await deps.deleteCalendarEventCommand(deps.db, input.scope, { id: input.id });
  if (!result) throw notFound("CalendarEvent");

  return deleteFileObjects(deps.s3Storage, result.deletedFiles);
}
