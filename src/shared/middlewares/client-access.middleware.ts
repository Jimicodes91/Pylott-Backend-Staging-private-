import { NextFunction, Request, Response } from 'express';

import HttpError from '../utils/errorHandler';
import { isClientRole } from './guard.middleware';
import { ProjectTask } from '@/models/project_task.model';
import { ProjectTaskAssignees } from '@/models/project_task_asignees.model';
import { TaskClientAssignees } from '@/models/task_client_assignees.model';
import { Contact } from '@/models/contact.model';

/**
 * True when a client may see/act on a task: it is client-facing AND assigned to them, either as a
 * task assignee (their user id) or as a client assignee (their contact id in this company).
 */
export const clientMayUseTask = async (user: any, task_id: string): Promise<boolean> => {
  const task: any = await ProjectTask.query().findById(task_id).where({ company_id: user.company_id }).whereNull('deleted_at');
  if (!task || !task.is_visible_to_client) return false;

  const asAssignee = await ProjectTaskAssignees.query().where({ task_id, assignee_id: user.id }).whereNull('deleted_at').first();
  if (asAssignee) return true;

  const contact: any = await Contact.query().where({ email: user.email, company_id: user.company_id }).whereNull('deleted_at').first();
  if (!contact) return false;
  const asClient = await TaskClientAssignees.query().where({ task_id, client_id: contact.id }).whereNull('deleted_at').first();
  return !!asClient;
};

/** Route guard: clients may only reach tasks (in :task_id) that are client-facing and assigned to them. */
export const clientTaskAccess = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    if (!isClientRole(user?.role)) return next();
    if (await clientMayUseTask(user, req.params.task_id)) return next();
    return next(new HttpError('Task not found', 404));
  } catch (error: any) {
    return next(new HttpError(error.message || 'Access check failed', 500));
  }
};
