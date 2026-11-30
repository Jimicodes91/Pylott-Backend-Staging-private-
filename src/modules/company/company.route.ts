import { container } from 'tsyringe';

import { Server } from '@/shared/types/http.type';
import { CompanyController } from './company.controller';
import { schemaValidator } from '@/shared/middlewares/validator.middleware';
import { createCompanyValidationRule, updateCompanyValidationRule } from '@/shared/validations/company';
import { authenticateUser, requireSameCompany, requireSelf } from '@/shared/middlewares/guard.middleware';
import { UserRoles } from '@/shared/enums';

const companyController = container.resolve(CompanyController);
export const companyRoutes = (prefix: string, server: Server) => {
  server.post(`${prefix}/create/:id`, authenticateUser, requireSelf('id'), schemaValidator(createCompanyValidationRule), companyController.createCompany);

  server.get(`${prefix}/company/:companyId/subscription`, authenticateUser, requireSameCompany('companyId'), companyController.getCompanySubscription);

  // Update company details
  server.put(`${prefix}/:id`, authenticateUser, requireSameCompany('id', [UserRoles.ADMIN]), schemaValidator(updateCompanyValidationRule), companyController.updateCompany);
};
