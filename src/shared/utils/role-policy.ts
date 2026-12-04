import { UserRoles } from '@/shared/enums';

/**
 * Who can give which role inside a workspace (company).
 *
 * - super_admin: the workspace owner. Only created by workspace signup — it can never be given
 *   through an invite, "add user", or any other endpoint. One owner manages everyone else.
 * - The owner can add and remove every other kind of user (admin, consultant, client).
 * - An admin can bring in consultants and clients, but not other admins.
 * - Nobody can remove, deactivate or change a super_admin through the team-management endpoints.
 */
const ASSIGNABLE_BY: Partial<Record<UserRoles, UserRoles[]>> = {
  [UserRoles.SUPER_ADMIN]: [UserRoles.ADMIN, UserRoles.CONSULTANT, UserRoles.CLIENT],
  [UserRoles.ADMIN]: [UserRoles.CONSULTANT, UserRoles.CLIENT],
};

/** Roles the caller may give to someone they invite or add to their workspace. */
export const assignableRoles = (callerRole?: string): UserRoles[] => ASSIGNABLE_BY[callerRole as UserRoles] ?? [];

/** True when a caller with `callerRole` may invite/add someone as `targetRole`. */
export const canAssignRole = (callerRole: string | undefined, targetRole: string | undefined): boolean => !!targetRole && assignableRoles(callerRole).includes(targetRole as UserRoles);

/** True when the caller may remove, deactivate or reactivate a member whose role is `targetRole`. */
export const canManageMember = (callerRole: string | undefined, targetRole: string | undefined): boolean => callerRole === UserRoles.SUPER_ADMIN && targetRole !== UserRoles.SUPER_ADMIN;

export const roleNotAssignableMessage = (callerRole: string | undefined, targetRole: string | undefined): string => {
  if (targetRole === UserRoles.SUPER_ADMIN) return 'The workspace owner (super admin) role is only created at signup and cannot be given to anyone';
  const allowed = assignableRoles(callerRole);
  return allowed.length ? `You can only add users as: ${allowed.join(', ')}` : 'You do not have permission to add users to this workspace';
};
