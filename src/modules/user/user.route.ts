import { container } from 'tsyringe';

import { UserController } from './user.controller';
import { Server } from '@/shared/types/http.type';
import { uploadProfilePicture } from '@/shared/utils/file-upload';
import { authenticateUser, authorizeRole, requireSameCompany, requireSelf } from '@/shared/middlewares/guard.middleware';
import { UserRoles } from '@/shared/enums';

const userController = container.resolve(UserController);

export const userRoutes = (prefix: string, server: Server) => {
  // Same-workspace check for reading another user happens in the controller.
  server.get(`${prefix}/:userId`, authenticateUser, userController.getUser);
  // Only the account owner can change their own profile (including email).
  server.put(`${prefix}/profile/:userId`, authenticateUser, requireSelf('userId'), uploadProfilePicture.single('pfp'), userController.updateProfile);

  // Multi-company routes
  server.post(`${prefix}/:userId/companies`, authenticateUser, authorizeRole([UserRoles.ADMIN]), userController.addUserToCompany);
  server.get(`${prefix}/:userId/companies`, authenticateUser, requireSelf('userId'), userController.getUserCompanies);
  server.delete(`${prefix}/:userId/companies/:companyId`, authenticateUser, requireSameCompany('companyId', [UserRoles.ADMIN]), userController.removeUserFromCompany);
};
