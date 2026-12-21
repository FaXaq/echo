import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { SearchDateRange, SearchResult, SearchResultType } from "../domain/index.js";
import type { SearchOrganizationQueryPort } from "../infrastructure/search-organization.query.port.js";

export async function searchOrganization(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    searchOrganizationQuery: SearchOrganizationQueryPort;
  },
  input: { scope: OrganizationScope; query: string; dateRange?: SearchDateRange },
): Promise<SearchResult[]> {
  const { scope, query, dateRange } = input;
  const canRead = async (
    permissions: Parameters<CheckOrganizationPermission>[0]["permissions"],
  ) => {
    const { success } = await deps.userHasPermissionInOrganization({
      organizationId: scope.organizationId,
      permissions,
    });
    return success;
  };

  const [events, songs, playlists, drive] = await Promise.all([
    canRead({ calendarEvent: ["read"] }),
    canRead({ song: ["read"] }),
    canRead({ playlist: ["read"] }),
    canRead({ drive: ["read"] }),
  ]);

  const types: SearchResultType[] = [];
  if (events) types.push("event");
  if (songs) types.push("song");
  if (playlists) types.push("playlist");
  if (drive) types.push("folder", "file");
  if (types.length === 0) return [];

  return deps.searchOrganizationQuery(deps.db, scope, { query, dateRange, types });
}
