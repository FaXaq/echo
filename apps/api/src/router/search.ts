import { z } from "zod";
import { searchOrganization } from "@echo/modules/search/app";
import { searchOrganizationQueryFactory } from "@echo/modules/search/infrastructure";
import { organizationProcedure, router } from "../trpc";

const searchOrganizationQuery = searchOrganizationQueryFactory();

export const makeSearchRouter = () =>
  router({
    searchOrganization: organizationProcedure
      .input(
        z.object({
          query: z.string().trim().min(2).max(100),
          dateRange: z.object({ from: z.coerce.date(), to: z.coerce.date() }).optional(),
        }),
      )
      .query(({ ctx, input }) =>
        searchOrganization(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            searchOrganizationQuery,
          },
          { scope: ctx.organizationScope, query: input.query, dateRange: input.dateRange },
        ),
      ),
  });
