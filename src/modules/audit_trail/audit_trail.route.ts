import { container } from 'tsyringe';

import { authenticateUser as authGuard, authorizeRole, requirePlatformAdmin } from '@/shared/middlewares/guard.middleware';
import { Server } from '@/shared/types/http.type';
import { UserRoles } from '@/shared/enums';
import { AuditTrailController } from './audit_trail.controller';

const auditTrailController = container.resolve(AuditTrailController);

export const auditTrailRoutes = (prefix: string, server: Server) => {
  // A workspace's activity log is for its staff; the platform-wide admin log is for Pylott staff only (X4).
  server.get(`${prefix}/projects`, authGuard, authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]), auditTrailController.getAuditTrail);
  server.get(`${prefix}/all`, authGuard, authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]), auditTrailController.getAllActivityLogs);
  server.get(`${prefix}/admin`, authGuard, requirePlatformAdmin, auditTrailController.getAdminActivities);
};
