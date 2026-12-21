import { isAPIError, organizationRoles, organizationRoleSchema } from "@echo/auth";
import type { OrganizationRole } from "@echo/auth";
import type { CheckOrganizationPermissionPortFactory } from "./user-has-permission-in-organization.check.port.js";

export const userHasPermissionInOrganizationCheckFactory: CheckOrganizationPermissionPortFactory =
  ({ auth, userId, headers }) => {
    const memberRoles = new Map<string, Promise<OrganizationRole[] | null>>();

    // Null when the user is not a member.
    async function loadMemberRoles(organizationId: string) {
      try {
        const { role } = await auth.api.getActiveMemberRole({ headers, query: { organizationId } });
        // better-auth stores several roles as "admin,member".
        return role.split(",").flatMap((name) => organizationRoleSchema.safeParse(name).data ?? []);
      } catch (error) {
        if (isAPIError(error) && error.status === "FORBIDDEN") return null;
        throw error;
      }
    }

    function getMemberRoles(organizationId: string) {
      const roles = memberRoles.get(organizationId) ?? loadMemberRoles(organizationId);
      memberRoles.set(organizationId, roles);
      return roles;
    }

    return async ({ organizationId, permissions }) => {
      if (!userId || !organizationId) return { success: false, error: null, role: null };

      // Not `auth.api.hasPermission`, which reads the session and the member again on every call.
      // Sound while roles are static: no `dynamicAccessControl`.
      const roles = await getMemberRoles(organizationId);
      if (!roles) return { success: false, error: null, role: null };

      // `authorize` denies an empty request, which here only asks for membership.
      const isMembershipCheck = Object.keys(permissions ?? {}).length === 0;
      const success =
        isMembershipCheck ||
        roles.some((role) => organizationRoles[role].authorize(permissions).success);

      return { success, error: null, role: roles[0] ?? null };
    };
  };
