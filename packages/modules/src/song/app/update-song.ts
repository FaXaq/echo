import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { Song, SongType } from "../domain/index.js";
import type { UpdateSongCommandPort } from "../infrastructure/update-song.command.port.js";

export async function updateSong(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    updateSongCommand: UpdateSongCommandPort;
  },
  input: {
    id: string;
    scope: OrganizationScope;
    userId: string;
    title: string;
    artist?: string | null;
    bpm?: number | null;
    key?: string | null;
    type?: SongType | null;
  },
): Promise<Song> {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { song: ["update"] },
  });
  if (!success) throw forbidden({ entity: "Song", action: "update" });

  const updated = await deps.updateSongCommand(deps.db, input.scope, {
    id: input.id,
    userId: input.userId,
    title: input.title,
    artist: input.artist ?? null,
    bpm: input.bpm ?? null,
    key: input.key ?? null,
    type: input.type ?? null,
  });

  if (!updated) throw notFound("Song");
  return updated;
}
