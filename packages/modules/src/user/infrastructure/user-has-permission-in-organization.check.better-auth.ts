import { isAPIError, organizationRoleHasPermission } from "@echo/auth";
import type { OrganizationRole } from "@echo/auth";
import type { CheckOrganizationPermissionPortFactory } from "./user-has-permission-in-organization.check.port.js";

// Instantiate once per request: roles are cached for the lifetime of the returned check.
export const userHasPermissionInOrganizationCheckFactory: CheckOrganizationPermissionPortFactory = (
  deps,
) => {
  const rolesByOrganizationId = new Map<string, Promise<OrganizationRole | null>>();

  const fetchRole = async (organizationId: string) => {
    try {
      const { role } = await deps.auth.api.getActiveMemberRole({
        headers: deps.headers,
        query: { organizationId },
      });
      return role;
    } catch (error) {
      if (isAPIError(error) && error.status === "FORBIDDEN") return null;
      throw error;
    }
  };

  const getRole = (organizationId: string) => {
    const cached = rolesByOrganizationId.get(organizationId);
    if (cached) return cached;

    const role = fetchRole(organizationId);
    rolesByOrganizationId.set(organizationId, role);
    return role;
  };

  return async ({ organizationId, permissions }) => {
    if (!deps.userId || !organizationId) {
      return { success: false, error: null, role: null };
    }

    const role = await getRole(organizationId);
    if (!role) {
      return { success: false, error: null, role: null };
    }

    const success =
      Object.keys(permissions).length === 0 || organizationRoleHasPermission(role, permissions);

    return { success, error: null, role };
  };
};
