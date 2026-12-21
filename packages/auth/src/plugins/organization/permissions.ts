import type { OrganizationOptions, Role } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc, ownerAc } from "better-auth/plugins/organization/access";
import z from "zod";

const calendarEventActions = ["create", "read", "update", "delete"] as const;
const driveActions = ["create", "read", "delete", "update", "export"] as const;
const planActions = ["create", "read", "delete", "update"] as const;
const quotaActions = ["create", "read", "delete", "update"] as const;
const playlistActions = ["create", "read", "delete", "update"] as const;
const songActions = ["create", "read", "delete", "update"] as const;
const outreachActions = ["create", "read", "delete", "update"] as const;
const contactActions = ["create", "read", "delete", "update"] as const;
const expenseActions = ["create", "read", "delete", "update"] as const;

export const statement = {
  ...defaultStatements,
  calendarEvent: [...calendarEventActions],
  drive: [...driveActions],
  plan: [...planActions],
  quota: [...quotaActions],
  playlist: [...playlistActions],
  song: [...songActions],
  outreach: [...outreachActions],
  contact: [...contactActions],
  expense: [...expenseActions],
} as const;

export const ac = createAccessControl(statement);

const member = ac.newRole({
  calendarEvent: [...calendarEventActions],
  drive: [...driveActions],
  quota: [...quotaActions],
  playlist: [...playlistActions],
  song: [...songActions],
  outreach: [...outreachActions],
  contact: [...contactActions],
  expense: [...expenseActions],
});

// Default Better-Auth role
const owner = ac.newRole({
  ...ownerAc.statements,
  calendarEvent: [...calendarEventActions],
  drive: [...driveActions],
  plan: [...planActions],
  quota: [...quotaActions],
  playlist: [...playlistActions],
  song: [...songActions],
  outreach: [...outreachActions],
  contact: [...contactActions],
  expense: [...expenseActions],
});

// Default Better-Auth role
const admin = ac.newRole({
  ...adminAc.statements,
  calendarEvent: [...calendarEventActions],
  drive: [...driveActions],
  plan: [...planActions],
  quota: [...quotaActions],
  playlist: [...playlistActions],
  song: [...songActions],
  outreach: [...outreachActions],
  contact: [...contactActions],
  expense: [...expenseActions],
});

// Define roles
export const organizationRoleSchema = z.enum(["member", "owner", "admin"]);
export type OrganizationRole = z.infer<typeof organizationRoleSchema>;
export const organizationRole = organizationRoleSchema.enum;

export const roles: Record<OrganizationRole, Role> = {
  member,
  owner,
  admin,
} as const;

export const organizationPluginConfig = {
  ac,
  roles,
} satisfies OrganizationOptions;

// Mirrors better-auth's hasPermission: a member can hold several comma-separated roles, any of which may authorize.
export const organizationRoleHasPermission = (
  role: string,
  permissions: Parameters<Role["authorize"]>[0],
) =>
  role.split(",").some((name) => {
    const parsed = organizationRoleSchema.safeParse(name);
    return parsed.success && roles[parsed.data].authorize(permissions).success;
  });
