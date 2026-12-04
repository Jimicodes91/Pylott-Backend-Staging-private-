import { container } from 'tsyringe';

import { NextFunction, Request, Response } from 'express';

import { authenticateUser as authGuard, isPlatformAdmin } from '@/shared/middlewares/guard.middleware';
import { Server } from '@/shared/types/http.type';
import HttpError from '@/shared/utils/errorHandler';
import { FormsController } from './forms.controller';
import { FormTemplate } from './models/form-template.model';

/** Template sub-resources (fields, versions) must belong to the caller's workspace; system templates are read-only. */
const templateInCallersCompany = async (req: Request, _res: Response, next: NextFunction) => {
  const user = (req as any).user;
  const template = await FormTemplate.query().findById(req.params.template_id);
  const own = !!template && template.company_id === user?.company_id;
  // Shared system templates (no company) can be read by anyone, but only changed by platform admins.
  const sharedRead = !!template && !template.company_id && req.method === 'GET';
  if (!template || (!own && !sharedRead && !isPlatformAdmin(user))) {
    return next(new HttpError('Template not found', 404));
  }
  return next();
};

const formsController = container.resolve(FormsController);

export const formsRoutes = (prefix: string, server: Server) => {
  // Template CRUD
  server.post(`${prefix}/templates`, authGuard, formsController.createTemplate);
  server.get(`${prefix}/templates`, authGuard, formsController.getTemplates);
  server.get(`${prefix}/templates/:template_id`, authGuard, formsController.getTemplate);
  server.patch(`${prefix}/templates/:template_id`, authGuard, formsController.updateTemplate);
  server.delete(`${prefix}/templates/:template_id`, authGuard, formsController.deleteTemplate);

  // Template actions
  server.post(`${prefix}/templates/:template_id/clone`, authGuard, formsController.cloneTemplate);
  server.post(`${prefix}/templates/:template_id/publish`, authGuard, formsController.publishTemplate);

  // Field CRUD (reorder must come before :field_id to avoid param matching)
  server.patch(`${prefix}/templates/:template_id/fields/reorder`, authGuard, templateInCallersCompany, formsController.reorderFields);
  server.post(`${prefix}/templates/:template_id/fields`, authGuard, templateInCallersCompany, formsController.createField);
  server.patch(`${prefix}/templates/:template_id/fields/:field_id`, authGuard, templateInCallersCompany, formsController.updateField);
  server.delete(`${prefix}/templates/:template_id/fields/:field_id`, authGuard, templateInCallersCompany, formsController.deleteField);

  // Versions
  server.get(`${prefix}/templates/:template_id/versions`, authGuard, templateInCallersCompany, formsController.getVersions);
  server.get(`${prefix}/templates/:template_id/versions/:version_number`, authGuard, templateInCallersCompany, formsController.getVersion);

  // Submissions
  server.post(`${prefix}/submissions`, authGuard, formsController.createSubmission);
  server.get(`${prefix}/submissions/task/:task_id`, authGuard, formsController.getSubmissionsByTask);
  server.patch(`${prefix}/submissions/:submission_id/finalize`, authGuard, formsController.finalizeSubmission);

  // Pre-fill
  server.get(`${prefix}/prefill/:template_id/:client_id`, authGuard, formsController.getPreFillData);
};
