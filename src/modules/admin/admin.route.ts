import { container } from 'tsyringe';

import { Server } from '@/shared/types/http.type';
import { NextFunction, Request, Response } from 'express';

import { authenticateUser, isPlatformAdmin, requirePlatformAdmin, requireSameCompany } from '@/shared/middlewares/guard.middleware';
import { UserCompanyRepository, UserRepository } from '@/repositories';
import { canManageMember } from '@/shared/utils/role-policy';
import { UserRoles } from '@/shared/enums';
import HttpError from '@/shared/utils/errorHandler';
import { SysAdminController } from './admin.controller';

const sysAdminController = container.resolve(SysAdminController);

// Every system-admin endpoint requires a logged-in platform admin (see requirePlatformAdmin).
const platformAdminOnly = [authenticateUser, requirePlatformAdmin];

/**
 * Workspace owners and admins also use two of these endpoints (their own team list and
 * activating/deactivating their own members). Activating/deactivating is allowed for a platform
 * admin, or for the owner/an admin acting on a non-owner member of their own company (not themselves).
 * For workspace callers the controller switches the membership in that company, not the global account.
 */
const userInCallersCompany = async (req: Request, _res: Response, next: NextFunction) => {
  const caller = (req as any).user;
  if (isPlatformAdmin(caller)) return next();
  const target = await container.resolve(UserRepository).findOne({ id: req.params.id });
  const membership: any = target && caller?.company_id ? await container.resolve(UserCompanyRepository).getUserCompany(target.id, caller.company_id) : null;
  const targetRole = membership?.role ?? target?.role;
  if (!target || !membership || target.id === caller?.id || !canManageMember(caller?.role, targetRole)) {
    return next(new HttpError('Access denied. You can only activate or deactivate other admins, consultants or clients in your workspace.', 403));
  }
  return next();
};

export const sysAdminRoutes = (prefix: string, server: Server) => {
  server.get(`${prefix}/dashboard`, ...platformAdminOnly, sysAdminController.getDashboardSummary);
  server.get(`${prefix}/companies`, ...platformAdminOnly, sysAdminController.getAllCompanies);
  server.get(`${prefix}/all`, ...platformAdminOnly, sysAdminController.getAllUsers);
  server.get(`${prefix}/active`, ...platformAdminOnly, sysAdminController.getActiveUsers);

  server.get(`${prefix}/companies/:id`, ...platformAdminOnly, sysAdminController.getCompanyDetails);
  server.get(`${prefix}/all-admin`, ...platformAdminOnly, sysAdminController.getAllAdmins);

  server.get(`${prefix}/count`, ...platformAdminOnly, sysAdminController.getTotalCompanies);

  server.get(`${prefix}/count-sub`, ...platformAdminOnly, sysAdminController.getTotalSubscriptions);

  server.get(`${prefix}/all-sysadmins`, ...platformAdminOnly, sysAdminController.getAllSysAdmins);

  // In admin.routes.ts
  server.get(`${prefix}/companies/:companyId/users`, authenticateUser, requireSameCompany('companyId', [UserRoles.ADMIN]), sysAdminController.getCompanyUsers);

  server.patch(`${prefix}/companies/:id/status`, ...platformAdminOnly, sysAdminController.updateCompanyStatus);
  server.post(`${prefix}/companies/:id/subscribe`, ...platformAdminOnly, sysAdminController.subscribeCompany);

  server.post(`${prefix}/companies/:id/cancel-subscription`, ...platformAdminOnly, sysAdminController.cancelSubscription);

  server.post(`${prefix}/companies/:id/renew-subscription`, ...platformAdminOnly, sysAdminController.renewSubscription);
  server.post(`${prefix}/sysadmins`, ...platformAdminOnly, sysAdminController.addSysAdmin);

  server.patch(`${prefix}/sysadmins/:id/deactivate`, ...platformAdminOnly, sysAdminController.deactivateSysAdmin);
  // In admin.routes.ts
  server.patch(`${prefix}/users/:id/status`, authenticateUser, userInCallersCompany, sysAdminController.updateUserStatus);
};
