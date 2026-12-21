import { makeServerAuth } from "@echo/auth";
import { makeDbAdapter } from "@echo/db";
import { expect, it, vi } from "vitest";
import { userHasPermissionInOrganizationCheckFactory } from "./user-has-permission-in-organization.check.better-auth.js";

const { pool } = makeDbAdapter({
  host: "localhost",
  port: 5432,
  user: "test",
  password: "test",
  name: "test",
});

it("looks up the role once per organization and evaluates permissions from it", async () => {
  const auth = makeServerAuth({ secret: "test", pool, baseUrl: "http://localhost" });
  const getActiveMemberRole = vi
    .spyOn(auth.api, "getActiveMemberRole")
    .mockResolvedValue({ role: "member" });
  const check = userHasPermissionInOrganizationCheckFactory({
    auth,
    userId: "user-1",
    headers: new Headers(),
  });

  const [membership, allowed, refused] = await Promise.all([
    check({ organizationId: "org-1", permissions: {} }),
    check({ organizationId: "org-1", permissions: { song: ["create"] } }),
    check({ organizationId: "org-1", permissions: { plan: ["update"] } }),
  ]);

  expect(membership).toEqual({ success: true, error: null, role: "member" });
  expect(allowed).toEqual({ success: true, error: null, role: "member" });
  expect(refused).toEqual({ success: false, error: null, role: "member" });
  expect(getActiveMemberRole).toHaveBeenCalledTimes(1);

  await check({ organizationId: "org-2", permissions: {} });
  expect(getActiveMemberRole).toHaveBeenCalledTimes(2);
});
