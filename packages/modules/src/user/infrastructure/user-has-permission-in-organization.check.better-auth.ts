import { isAPIError, organizationRoles, organizationRoleSchema } from "@echo/auth";
import type { OrganizationRole } from "@echo/auth";
import type { CheckOrganizationPermissionPortFactory } from "./user-has-permission-in-organization.check.port.js";

export const userHasPermissionInOrganizationCheckFactory: CheckOrganizationPermissionPortFactory =
  ({ auth, userId, headers }) => {
    const memberRoles = new Map<string, Promise<OrganizationRole | null>>();

    async function loadMemberRole(organizationId: string) {
      try {
        const { role } = await auth.api.getActiveMemberRole({ headers, query: { organizationId } });
        return organizationRoleSchema.safeParse(role).data ?? null;
      } catch (error) {
        if (isAPIError(error) && error.status === "FORBIDDEN") return null;
        throw error;
      }
    }

    function getMemberRole(organizationId: string) {
      const memberRole = memberRoles.get(organizationId) ?? loadMemberRole(organizationId);
      memberRoles.set(organizationId, memberRole);
      return memberRole;
    }

    return async ({ organizationId, permissions }) => {
      if (!userId || !organizationId) return { success: false, error: null, role: null };

      // Not `auth.api.hasPermission`, which reads the session and the member again on every call.
      // Sound while roles are static: no `dynamicAccessControl`.
      const role = await getMemberRole(organizationId);
      if (!role) return { success: false, error: null, role: null };

      // `authorize` denies an empty request, which here only asks for membership.
      const isMembershipCheck = Object.keys(permissions ?? {}).length === 0;
      const success = isMembershipCheck || organizationRoles[role].authorize(permissions).success;

      return { success, error: null, role };
    };
  };
