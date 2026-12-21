import { describe, expect, it, vi } from "vitest";
import { makeDbAdapter } from "@echo/db";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { SearchOrganizationQueryPort } from "../infrastructure/index.js";
import { searchOrganization } from "./search-organization.js";

const scope = createOrganizationScope("org-1");

const { db } = makeDbAdapter({
  host: "localhost",
  port: 5432,
  user: "test",
  password: "test",
  name: "test",
});

const allowing =
  (isAllowed: (resource: string) => boolean): CheckOrganizationPermission =>
  async ({ permissions }) => ({
    success: Object.keys(permissions).every(isAllowed),
    error: null,
    role: null,
  });

describe("searchOrganization", () => {
  it("searches every type when all are readable", async () => {
    const searchOrganizationQuery = vi.fn<SearchOrganizationQueryPort>(async () => []);
    const dateRange = { from: new Date(2027, 2, 12), to: new Date(2027, 2, 13) };

    await searchOrganization(
      { db, userHasPermissionInOrganization: allowing(() => true), searchOrganizationQuery },
      { scope, query: "12 mars", dateRange },
    );

    expect(searchOrganizationQuery).toHaveBeenCalledWith(db, scope, {
      query: "12 mars",
      dateRange,
      types: ["event", "song", "playlist", "folder", "file"],
    });
  });

  it("leaves out types the member cannot read", async () => {
    const searchOrganizationQuery = vi.fn<SearchOrganizationQueryPort>(async () => []);

    await searchOrganization(
      {
        db,
        userHasPermissionInOrganization: allowing((resource) => resource !== "drive"),
        searchOrganizationQuery,
      },
      { scope, query: "demo" },
    );

    expect(searchOrganizationQuery).toHaveBeenCalledWith(
      db,
      scope,
      expect.objectContaining({ types: ["event", "song", "playlist"] }),
    );
  });

  it("returns nothing without querying when no type is readable", async () => {
    const searchOrganizationQuery = vi.fn<SearchOrganizationQueryPort>(async () => []);

    const results = await searchOrganization(
      { db, userHasPermissionInOrganization: allowing(() => false), searchOrganizationQuery },
      { scope, query: "demo" },
    );

    expect(results).toEqual([]);
    expect(searchOrganizationQuery).not.toHaveBeenCalled();
  });
});
