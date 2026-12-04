import { UserRoles } from '@/shared/enums';

/**
 * Who can give which role inside a workspace (company).
 *
 * - super_admin: the workspace owner. Only created by workspace signup — it can never be given
 *   through an invite, "add user", or any other endpoint. One owner manages everyone else.
 * - Only the owner can add admins. Admins can bring in consultants and clients.
 * - The owner and admins can deactivate/reactivate/remove admins and consultants (someone leaving).
 * - The owner, admins and consultants can uninvite clients.
 * - Nobody can remove, deactivate or change a super_admin through the team-management endpoints,
 *   and nobody can deactivate or remove themselves.
 */
const ASSIGNABLE_BY: Partial<Record<UserRoles, UserRoles[]>> = {
  [UserRoles.SUPER_ADMIN]: [UserRoles.ADMIN, UserRoles.CONSULTANT, UserRoles.CLIENT],
  [UserRoles.ADMIN]: [UserRoles.CONSULTANT, UserRoles.CLIENT],
};

/** Roles the caller may give to someone they invite or add to their workspace. */
export const assignableRoles = (callerRole?: string): UserRoles[] => ASSIGNABLE_BY[callerRole as UserRoles] ?? [];

/** True when a caller with `callerRole` may invite/add someone as `targetRole`. */
export const canAssignRole = (callerRole: string | undefined, targetRole: string | undefined): boolean => !!targetRole && assignableRoles(callerRole).includes(targetRole as UserRoles);

const MEMBER_MANAGERS: string[] = [UserRoles.SUPER_ADMIN, UserRoles.ADMIN];
const MANAGEABLE_MEMBERS: string[] = [UserRoles.ADMIN, UserRoles.CONSULTANT, UserRoles.CLIENT];

/**
 * True when the caller may remove, deactivate or reactivate a member whose role is `targetRole`
 * (owner or admin acting on an admin, consultant or client — never on the owner).
 * Callers must also refuse when the target is the caller themselves.
 */
export const canManageMember = (callerRole: string | undefined, targetRole: string | undefined): boolean =>
  MEMBER_MANAGERS.includes(callerRole as string) && MANAGEABLE_MEMBERS.includes(targetRole as string);

/** Roles that may uninvite (remove portal access for) a client. */
export const CLIENT_UNINVITERS: UserRoles[] = [UserRoles.SUPER_ADMIN, UserRoles.ADMIN, UserRoles.CONSULTANT];
export const canUninviteClient = (callerRole: string | undefined): boolean => CLIENT_UNINVITERS.includes(callerRole as UserRoles);

export const roleNotAssignableMessage = (callerRole: string | undefined, targetRole: string | undefined): string => {
  if (targetRole === UserRoles.SUPER_ADMIN) return 'The workspace owner (super admin) role is only created at signup and cannot be given to anyone';
  const allowed = assignableRoles(callerRole);
  return allowed.length ? `You can only add users as: ${allowed.join(', ')}` : 'You do not have permission to add users to this workspace';
};
