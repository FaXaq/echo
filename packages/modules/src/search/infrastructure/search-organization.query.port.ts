import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { SearchDateRange, SearchResult, SearchResultType } from "../domain/index.js";

export type SearchOrganizationQueryInput = {
  query: string;
  dateRange?: SearchDateRange;
  types: SearchResultType[];
};

export type SearchOrganizationQueryPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: SearchOrganizationQueryInput,
) => Promise<SearchResult[]>;

export type SearchOrganizationQueryPortFactory = () => SearchOrganizationQueryPort;
