import { container } from 'tsyringe';
import { Server } from '@/shared/types/http.type';

import { authenticateUser, authorizeRole } from '@/shared/middlewares/guard.middleware';
import { UserRoles } from '@/shared/enums';
import { ClientController } from './clients.controller';

const clientController = container.resolve(ClientController);

export const clientRoutes = (prefix: string, server: Server) => {
  server.get(`${prefix}/:id/details`, authenticateUser, authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]), clientController.getClientDetails);
  server.get(`${prefix}/top/:companyId`, authenticateUser, authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]), clientController.getTopClients);
  server.get(`${prefix}/:id`, authenticateUser, authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]), clientController.getClientById);
};
