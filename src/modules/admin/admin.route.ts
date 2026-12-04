import { container } from 'tsyringe';

import { Server } from '@/shared/types/http.type';
import { NextFunction, Request, Response } from 'express';

import { authenticateUser, isPlatformAdmin, requirePlatformAdmin, requireSameCompany } from '@/shared/middlewares/guard.middleware';
import { UserRepository } from '@/repositories';
import { UserRoles } from '@/shared/enums';
import HttpError from '@/shared/utils/errorHandler';
import { SysAdminController } from './admin.controller';

const sysAdminController = container.resolve(SysAdminController);

// Every system-admin endpoint requires a logged-in platform admin (see requirePlatformAdmin).
const platformAdminOnly = [authenticateUser, requirePlatformAdmin];

/**
 * Workspace admins also use two of these endpoints (their own team list and activating/deactivating
 * their own users), so those allow a platform admin OR an admin acting inside their own company.
 */
const userInCallersCompany = async (req: Request, _res: Response, next: NextFunction) => {
  const caller = (req as any).user;
  if (isPlatformAdmin(caller)) return next();
  const isWorkspaceAdmin = caller?.role === UserRoles.SUPER_ADMIN || caller?.role === UserRoles.ADMIN;
  const target = await container.resolve(UserRepository).findOne({ id: req.params.id });
  if (!isWorkspaceAdmin || !target || !caller.company_id || target.company_id !== caller.company_id) {
    return next(new HttpError('Access denied. You do not have permission to access this resource.', 403));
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
