import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { LinkPlace } from "../domain/index.js";
import type {
  EventExistsInOrganizationQueryPort,
  FindFilesByIdsQueryPort,
  InsertLinksCommandPort,
  SongExistsInOrganizationQueryPort,
} from "../infrastructure/index.js";

export async function linkFiles(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    findFilesByIdsQuery: FindFilesByIdsQueryPort;
    eventExistsInOrganizationQuery: EventExistsInOrganizationQueryPort;
    songExistsInOrganizationQuery: SongExistsInOrganizationQueryPort;
    insertLinksCommand: InsertLinksCommandPort;
  },
  input: { fileIds: string[]; place: LinkPlace; userId: string; scope: OrganizationScope },
): Promise<void> {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["update"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "update" });

  const { place } = input;
  const exists =
    place.kind === "event"
      ? await deps.eventExistsInOrganizationQuery(deps.db, input.scope, { eventId: place.id })
      : await deps.songExistsInOrganizationQuery(deps.db, input.scope, { songId: place.id });
  if (!exists) throw notFound(place.kind === "event" ? "CalendarEvent" : "Song");

  const fileIds = [...new Set(input.fileIds)];
  const files = await deps.findFilesByIdsQuery(deps.db, input.scope, { ids: fileIds });
  if (files.length !== fileIds.length) throw notFound("File");

  await deps.insertLinksCommand(deps.db, input.scope, {
    fileIds,
    place: input.place,
    linkedBy: input.userId,
  });
}
