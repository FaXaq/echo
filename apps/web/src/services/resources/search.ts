import { queryOptions } from "@tanstack/react-query";
import type { RouterOutputs } from "@echo/api/router";
import { apiClient } from "@/services/api-client";
import { initResourceKey } from "./init-resource-key";

const { key, getResourceKey } = initResourceKey("search");

export { key };

export type SearchResult = RouterOutputs["search"]["searchOrganization"][number];

export function getOrganizationSearchQueryOptions(opts: {
  organizationId: string;
  query: string;
  dateRange?: { from: Date; to: Date };
}) {
  return queryOptions({
    queryKey: getResourceKey("searchOrganization", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.search.searchOrganization.query(params, { signal });
    },
  });
}
