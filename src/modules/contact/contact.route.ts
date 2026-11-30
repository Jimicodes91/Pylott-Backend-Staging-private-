import { container } from 'tsyringe';

import { Server } from '@/shared/types/http.type';
import { authenticateUser, authorizeRole } from '@/shared/middlewares/guard.middleware';
import { UserRoles } from '@/shared/enums';
import { ContactController } from './contact.controller';
import { schemaValidator } from '@/shared/middlewares/validator.middleware';
import { addContactValidationRule, updateContactValidationRule } from '@/shared/validations/contact';

const contactController = container.resolve(ContactController);

// Contacts are firm-side data: workspace staff only (super_admin is always allowed by authorizeRole).
const staffOnly = [authenticateUser, authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT])];

export const contactRoutes = (prefix: string, server: Server) => {
  // Add new contact
  server.post(`${prefix}`, ...staffOnly, schemaValidator(addContactValidationRule), contactController.addContact);

  // Get all contacts (paginated)
  server.get(`${prefix}`, ...staffOnly, contactController.getAllContacts);

  server.get(`${prefix}/:id`, ...staffOnly, contactController.getContact);

  server.get(`${prefix}/company/:companyId`, ...staffOnly, contactController.getContactsByCompany);

  server.put(`${prefix}/:id`, ...staffOnly, schemaValidator(updateContactValidationRule), contactController.updateContact);

  server.post(`${prefix}/search`, ...staffOnly, contactController.searchContacts);
};
