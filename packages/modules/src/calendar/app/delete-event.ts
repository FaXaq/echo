import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import { deleteFileObjects } from "@echo/modules/drive/app";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { DeleteCalendarEventCommandPort } from "../infrastructure/delete-calendar-event.command.port.js";

export type DeleteEventFileFailure = { fileId: string; error: unknown };

export async function deleteEvent(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    deleteCalendarEventCommand: DeleteCalendarEventCommandPort;
    s3Storage: S3StoragePort;
  },
  input: { id: string; deleteFiles: boolean; scope: OrganizationScope },
): Promise<DeleteEventFileFailure[]> {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { calendarEvent: ["delete"] },
  });
  if (!success) throw forbidden({ entity: "CalendarEvent", action: "delete" });

  const deleted = await deps.deleteCalendarEventCommand(deps.db, input.scope, {
    id: input.id,
    deleteFiles: input.deleteFiles,
  });
  if (!deleted) throw notFound("CalendarEvent");

  return deleteFileObjects(deps, deleted.deletedFiles);
}
