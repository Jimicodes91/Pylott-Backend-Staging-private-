import { container } from 'tsyringe';

import { authenticateUser as authGuard, authorizeRole } from '@/shared/middlewares/guard.middleware';
import { UserRoles } from '@/shared/enums';
import { schemaValidator } from '@/shared/middlewares/validator.middleware';
import { Server } from '@/shared/types/http.type';
import { clientResponseValidationRules, updateDocumentAttachmentValidationRules, updateUploadDocumentValidationRules, uploadDocumentValidationRules } from '@/shared/validations/docs';
import { documentRequestValidationRules } from '@/shared/validations/projects';

// Editing, deleting and requesting documents is firm-side work. Clients can list, open and upload.
const staffOnly = authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]);

// Lazy controller resolution with dynamic imports
const getDocumentController = async () => {
  const { DocsController } = await import('./docs.controller');
  return container.resolve(DocsController);
};

export const docsRoutes = (prefix: string, server: Server) => {
  /**
   * Documents
   */
  server.get(`${prefix}/:project_id/documents`, authGuard, async (req, res) => (await getDocumentController()).getAllDocuments(req, res));
  server.get(`${prefix}/:project_id/documents/:document_id`, authGuard, async (req, res) => (await getDocumentController()).getDocumentDetails(req, res));
  server.delete(`${prefix}/:project_id/documents/:document_id`, authGuard, staffOnly, async (req, res) => (await getDocumentController()).deleteDocument(req, res));
  server.patch(`${prefix}/:project_id/documents/:document_id`, authGuard, staffOnly, schemaValidator(updateUploadDocumentValidationRules), async (req, res) =>
    (await getDocumentController()).updateDocumentUpload(req, res),
  );
  server.post(`${prefix}/:project_id/documents`, authGuard, schemaValidator(uploadDocumentValidationRules), async (req, res) => (await getDocumentController()).uploadDocument(req, res));
  server.delete(`${prefix}/:project_id/documents/:document_id/attachments/:attachment_id`, authGuard, staffOnly, async (req, res) =>
    (await getDocumentController()).deleteDocumentAttachment(req, res),
  );
  server.patch(`${prefix}/:project_id/documents/:document_id/attachments/:attachment_id`, authGuard, staffOnly, schemaValidator(updateDocumentAttachmentValidationRules), async (req, res) =>
    (await getDocumentController()).updateDocumentAttachment(req, res),
  );

  /**
   * Document Request
   */
  server.post(`${prefix}/:project_id/document-requests`, authGuard, staffOnly, schemaValidator(documentRequestValidationRules), async (req, res) =>
    (await getDocumentController()).createDocumentRequest(req, res),
  );

  /**
   * Client Task Response (Part A) — an assigned client submits a task response.
   * Any attached file is routed through the hardened document path.
   * Full path: /api/v1/projects/tasks/:task_id/client-response
   */
  server.post(`${prefix}/tasks/:task_id/client-response`, authGuard, schemaValidator(clientResponseValidationRules), async (req, res) =>
    (await getDocumentController()).submitClientResponse(req, res),
  );
};
