import { container } from 'tsyringe';

import { authenticateUser as authGuard, authorizeRole } from '@/shared/middlewares/guard.middleware';
import { UserRoles } from '@/shared/enums';
import { clientTaskAccess } from '@/shared/middlewares/client-access.middleware';
import { schemaValidator } from '@/shared/middlewares/validator.middleware';
import { Server } from '@/shared/types/http.type';

import {
  addProjectMemberValidationRules,
  createCommentValidationRules,
  createMilestoneValidationRules,
  createNoteValidationRules,
  createProjectTypeValidationRules,
  createStandaloneTaskValidationRules,
  createTaskValidationRules,
  reorderMilestonesValidationRules,
  toggleNotePinValidationRules,
  updateMilestoneValidationRules,
  updateProjectTypeValidationRules,
  updateTaskValidationRules,
} from '@/shared/validations/projects';

// Firm-side changes (journeys, milestones, members, creating/deleting tasks, projects). Clients can't call these.
const staffOnly = authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]);

// Lazy controller resolution with dynamic imports
const getProjectController = async () => {
  const { ProjectController } = await import('./projects.controller');
  return container.resolve(ProjectController);
};

export const projectCoreRoutes = (prefix: string, server: Server) => {
  /**
   * Project Types
   */
  server.get(`${prefix}/types`, authGuard, async (req, res) => (await getProjectController()).getAllProjectTypes(req, res));
  server.get(`${prefix}/types/templates`, authGuard, async (req, res) => (await getProjectController()).getJourneyTemplates(req, res));
  server.get(`${prefix}/types/:project_type_id`, authGuard, async (req, res) => (await getProjectController()).getProjectTypeDetails(req, res));
  server.post(`${prefix}/types`, authGuard, staffOnly, schemaValidator(createProjectTypeValidationRules), async (req, res) => (await getProjectController()).createProjectType(req, res));
  server.patch(`${prefix}/types/:project_type_id`, authGuard, staffOnly, schemaValidator(updateProjectTypeValidationRules), async (req, res) =>
    (await getProjectController()).updateProjectTypeDetails(req, res),
  );
  server.delete(`${prefix}/types/:project_type_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).deleteProjectType(req, res));
  server.patch(`${prefix}/types/:project_type_id/milestones/reorder`, authGuard, staffOnly, schemaValidator(reorderMilestonesValidationRules), async (req, res) =>
    (await getProjectController()).reorderMilestones(req, res),
  );

  /**
   * Milestones
   */
  server.get(`${prefix}/types/:project_type_id/milestones`, authGuard, async (req, res) => (await getProjectController()).getAllMilestones(req, res));
  server.get(`${prefix}/types/:project_type_id/milestones/:milestone_id`, authGuard, async (req, res) => (await getProjectController()).getMilestoneDetails(req, res));
  server.post(`${prefix}/types/milestones`, authGuard, staffOnly, schemaValidator(createMilestoneValidationRules), async (req, res) => (await getProjectController()).createMilestone(req, res));
  server.patch(`${prefix}/types/milestones/:milestone_id`, authGuard, staffOnly, schemaValidator(updateMilestoneValidationRules), async (req, res) =>
    (await getProjectController()).updateMilestone(req, res),
  );
  server.delete(`${prefix}/types/:project_type_id/milestones/:milestone_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).deleteMilestone(req, res));

  /**
   * Project Members
   */
  server.get(`${prefix}/:project_id/available-assignees`, authGuard, staffOnly, async (req, res) => (await getProjectController()).getAvailableAssignees(req, res));
  server.get(`${prefix}/:project_id/members`, authGuard, staffOnly, async (req, res) => (await getProjectController()).getProjectMembers(req, res));
  server.post(`${prefix}/:project_id/members`, authGuard, staffOnly, schemaValidator(addProjectMemberValidationRules), async (req, res) => (await getProjectController()).addProjectMember(req, res));
  server.delete(`${prefix}/:project_id/members/:member_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).removeProjectMember(req, res));

  /**
   * Tasks
   */
  server.post(`${prefix}/tasks`, authGuard, staffOnly, schemaValidator(createStandaloneTaskValidationRules), async (req, res) => (await getProjectController()).createStandaloneTask(req, res));
  server.post(`${prefix}/:project_id/tasks`, authGuard, staffOnly, schemaValidator(createTaskValidationRules), async (req, res) => (await getProjectController()).createTask(req, res));
  server.get(`${prefix}/tasks`, authGuard, async (req, res) => (await getProjectController()).getAllTasks(req, res));
  server.get(`${prefix}/tasks/assigned-to-me/count`, authGuard, async (req, res) => (await getProjectController()).getMyAssignedTaskCount(req, res));
  server.get(`${prefix}/:project_id/tasks/:task_id`, authGuard, clientTaskAccess, async (req, res) => (await getProjectController()).getTaskById(req, res));
  server.patch(`${prefix}/:project_id/tasks/:task_id`, authGuard, staffOnly, schemaValidator(updateTaskValidationRules), async (req, res) => (await getProjectController()).updateTask(req, res));
  server.delete(`${prefix}/:project_id/tasks/:task_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).deleteTask(req, res));
  server.delete(`${prefix}/:project_id/tasks/:task_id/attachments/:attachment_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).deleteTaskAttachment(req, res));

  /**
   * Task Comments (project-bound)
   */
  server.post(`${prefix}/:project_id/tasks/:task_id/comments`, authGuard, staffOnly, schemaValidator(createCommentValidationRules), async (req, res) =>
    (await getProjectController()).createTaskComment(req, res),
  );
  server.get(`${prefix}/:project_id/tasks/:task_id/comments`, authGuard, staffOnly, async (req, res) => (await getProjectController()).getTaskComments(req, res));
  server.delete(`${prefix}/:project_id/tasks/:task_id/comments/:comment_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).deleteTaskComment(req, res));

  /**
   * Task Activity Log (project-bound)
   */
  server.get(`${prefix}/:project_id/tasks/:task_id/activity`, authGuard, staffOnly, async (req, res) => (await getProjectController()).getTaskActivity(req, res));

  /**
   * Task Status Transitions (project-bound)
   */
  server.patch(`${prefix}/:project_id/tasks/:task_id/signing-status`, authGuard, clientTaskAccess, async (req, res) => (await getProjectController()).updateSigningStatus(req, res));
  server.patch(`${prefix}/:project_id/tasks/:task_id/status`, authGuard, clientTaskAccess, async (req, res) => (await getProjectController()).updateTaskStatus(req, res));

  /**
   * Notes
   */
  server.post(`${prefix}/:project_id/notes`, authGuard, staffOnly, schemaValidator(createNoteValidationRules), async (req, res) => (await getProjectController()).createNote(req, res));
  server.get(`${prefix}/:project_id/notes`, authGuard, async (req, res) => (await getProjectController()).getAllNotes(req, res));
  server.get(`${prefix}/:project_id/notes/:note_id`, authGuard, async (req, res) => (await getProjectController()).getNoteDetails(req, res));
  server.patch(`${prefix}/:project_id/notes/:note_id/pin-state`, authGuard, staffOnly, schemaValidator(toggleNotePinValidationRules), async (req, res) =>
    (await getProjectController()).toggleNotePin(req, res),
  );
  // Staff choose whether a note shows in the client portal.
  server.patch(`${prefix}/:project_id/notes/:note_id/visibility`, authGuard, staffOnly, async (req, res) => (await getProjectController()).setNoteVisibility(req, res));

  /**
   * Comments
   */
  server.post(`${prefix}/:project_id/notes/:note_id/comments`, authGuard, staffOnly, schemaValidator(createCommentValidationRules), async (req, res) =>
    (await getProjectController()).createComment(req, res),
  );
  server.get(`${prefix}/:project_id/notes/:note_id/comments`, authGuard, staffOnly, async (req, res) => (await getProjectController()).getNoteComments(req, res));
  server.delete(`${prefix}/:project_id/notes/:note_id/comments/:comment_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).deleteComment(req, res));

  server.get(`${prefix}/metrics`, authGuard, staffOnly, async (req, res) => (await getProjectController()).projectMetrics(req, res));
  /**
   * Projects
   */
  server.get(`${prefix}`, authGuard, async (req, res) => (await getProjectController()).getAllProjects(req, res));
  server.get(`${prefix}/query`, authGuard, staffOnly, async (req, res) => (await getProjectController()).searchProjects(req, res));
  server.get(`${prefix}/:project_id`, authGuard, async (req, res) => (await getProjectController()).getProject(req, res));
  server.post(`${prefix}`, authGuard, staffOnly, async (req, res) => (await getProjectController()).createProject(req, res));
  server.patch(`${prefix}/:project_id`, authGuard, staffOnly, async (req, res) => (await getProjectController()).updateProject(req, res));
};
