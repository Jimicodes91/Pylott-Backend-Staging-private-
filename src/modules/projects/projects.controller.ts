import { Response } from 'express';
import { injectable } from 'tsyringe';

import { UserModelType } from '@/models/user.model';
import { AuthenticatedRequest } from '@/shared/types/express';
import { _ProjectType, AddProjectMember, CreateComment, CreateMilestoneType, CreateNote, CreateProjectType, CreateTask } from '@/shared/types/projects.type';
import { genericResponse } from '@/shared/utils/api-response';
import { MemberService } from './services/members.service';
import { MilestoneService } from './services/milestone.service';
import { NotesService } from './services/notes.service';
import { ProjectService } from './services/projects.service';
import { TaskService } from './services/task.service';
import { TaskCommentService } from './services/task-comment.service';
import { TypeService } from './services/type.service';
import { MetricsService } from './services/metrics.service';
import { ObjectLiteral } from '@/shared/types/general.type';
import { TaskActivityLog } from '@/models/task_activity_log.model';
import { isClientRole } from '@/shared/middlewares/guard.middleware';
import { StatusCodes } from 'http-status-codes';

/** Clients see only documents marked visible to them, wherever a project payload carries documents. */
const hideInternalDocuments = (data: any) => {
  const projects = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : data ? [data?.project ?? data] : [];
  for (const p of projects) {
    if (p && Array.isArray(p.documents)) p.documents = p.documents.filter((d: any) => !!d.is_visible_to_client);
  }
};

@injectable()
export class ProjectController {
  constructor(
    private readonly taskService: TaskService,
    private readonly taskCommentService: TaskCommentService,
    private readonly noteService: NotesService,
    private readonly projectService: ProjectService,
    private readonly milestoneService: MilestoneService,
    private readonly typeService: TypeService,
    private readonly memberService: MemberService,
    private readonly metricsService: MetricsService,
  ) {}

  getJourneyTemplates = async (_req: AuthenticatedRequest, res: Response) => {
    const { statusCode = null, ...others } = this.typeService.getJourneyTemplates();
    return genericResponse({ res, data: others, statusCode });
  };

  getAllProjectTypes = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = (req.user as UserModelType)?.company_id;
    const { statusCode = null, ...others } = await this.typeService.getAllProjectTypes(company_id);
    return genericResponse({ res, data: others, statusCode });
  };

  getProjectTypeDetails = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = (req.user as UserModelType)?.company_id;
    const { project_type_id } = req.params;
    const { statusCode = null, ...others } = await this.typeService.getProjectTypeDetails(company_id, project_type_id);
    return genericResponse({ res, data: others, statusCode });
  };

  createProjectType = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const payload = req.body as _ProjectType;
    const { statusCode = null, ...others } = await this.typeService.createProjectType(company_id, payload);
    return genericResponse({ res, data: others, statusCode });
  };

  updateProjectTypeDetails = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { project_type_id } = req.params;
    const payload = req.body as Partial<_ProjectType>;
    const { statusCode = null, ...others } = await this.typeService.updateProjectTypeDetails(company_id, project_type_id, payload);
    return genericResponse({ res, data: others, statusCode });
  };

  deleteProjectType = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { project_type_id } = req.params;
    const { statusCode = null, ...others } = await this.typeService.deleteProjectType(company_id, project_type_id);
    return genericResponse({ res, data: others, statusCode });
  };

  reorderMilestones = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { project_type_id } = req.params;
    const { milestone_ids } = req.body as { milestone_ids: string[] };
    const { statusCode = null, ...others } = await this.typeService.reorderMilestones(company_id, project_type_id, milestone_ids);
    return genericResponse({ res, data: others, statusCode });
  };

  // Milestone endpoints
  getAllMilestones = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user?.company_id;
    const { project_type_id } = req.params;
    const { statusCode = null, ...others } = await this.milestoneService.getAllMilestones(company_id, project_type_id as string);
    return genericResponse({ res, data: others, statusCode });
  };

  getMilestoneDetails = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user?.company_id;
    const { milestone_id, project_type_id } = req.params;
    const { statusCode = null, ...others } = await this.milestoneService.getMilestoneDetails(company_id, milestone_id, project_type_id);
    return genericResponse({ res, data: others, statusCode });
  };

  createMilestone = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const payload = req.body as CreateMilestoneType;
    const { statusCode = null, ...others } = await this.milestoneService.createMilestone(company_id, payload);
    return genericResponse({ res, data: others, statusCode });
  };

  updateMilestone = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { milestone_id } = req.params;
    const updateData = req.body as Partial<CreateMilestoneType>;
    const { statusCode = null, ...others } = await this.milestoneService.updateMilestone(company_id, milestone_id, updateData);
    return genericResponse({ res, data: others, statusCode });
  };

  deleteMilestone = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { milestone_id, project_type_id } = req.params;
    const { target_milestone_id } = req.body as { target_milestone_id: string };
    const { statusCode = null, ...others } = await this.milestoneService.deleteMilestone(company_id, milestone_id, project_type_id, target_milestone_id);
    return genericResponse({ res, data: others, statusCode });
  };

  getAllProjects = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { status, client_id, consultant_id, project_type_id, search } = req.query;

    // A client only ever lists their own projects, whatever the request asks for.
    const isClient = isClientRole(req.user?.role);
    const filters = {
      status: status as string,
      client_id: isClient ? (req.user.id as string) : (client_id as string),
      consultant_id: consultant_id as string,
      project_type_id: project_type_id as string,
      search: search as string,
    };

    const { statusCode = null, ...others } = await this.projectService.getAllProjects(company_id, filters);
    if (isClient) hideInternalDocuments(others.data);
    return genericResponse({ res, data: others, statusCode });
  };

  searchProjects = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { search } = req.query as ObjectLiteral;

    const { statusCode = null, ...others } = await this.projectService.searchProject(company_id, search as string);
    return genericResponse({ res, data: others, statusCode });
  };

  getProject = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = req.user.company_id;
    const { project_id } = req.params;

    const { statusCode = null, ...others } = await this.projectService.getProject(company_id, project_id);
    if (isClientRole(req.user?.role)) hideInternalDocuments(others.data);
    return genericResponse({ res, data: others, statusCode });
  };

  createProject = async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user as UserModelType;
    const payload = req.body as CreateProjectType;

    const { statusCode = null, ...others } = await this.projectService.createProject(user, payload);
    return genericResponse({ res, data: others, statusCode });
  };

  updateProject = async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user as UserModelType;
    const { project_id } = req.params;
    const payload = req.body as Partial<CreateProjectType>;
    const { statusCode = null, ...others } = await this.projectService.updateProject(user, project_id, payload);
    return genericResponse({ res, data: others, statusCode });
  };

  getProjectMembers = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = (req.user as UserModelType)?.company_id;
    const { project_id } = req.params;
    const qs = req.query;

    const { statusCode = null, ...others } = await this.memberService.getProjectMembers(company_id, project_id, qs);
    return genericResponse({ res, data: others, statusCode });
  };

  getAvailableAssignees = async (req: AuthenticatedRequest, res: Response) => {
    const company_id = (req.user as UserModelType)?.company_id;
    const { project_id } = req.params;
    const category = (req.query.category as string) || 'internal';

    const { statusCode = null, ...others } = await this.memberService.getAvailableAssignees(company_id, project_id, category);
    return genericResponse({ res, data: others, statusCode });
  };

  addProjectMember = async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user as UserModelType;
    const { project_id } = req.params;
    const payload = req.body as AddProjectMember;

    const { statusCode = null, ...others } = await this.memberService.addProjectMember(user, project_id, payload);
    return genericResponse({ res, data: others, statusCode });
  };

  removeProjectMember = async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user as UserModelType;
    const { project_id, member_id } = req.params;

    const { statusCode = null, ...others } = await this.memberService.removeProjectMember(user, project_id, member_id);
    return genericResponse({ res, data: others, statusCode });
  };

  createTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id } = req.params;
    const payload = req.body as CreateTask;

    const { statusCode = null, ...others } = await this.taskService.createTask(user, project_id, payload);
    genericResponse({ res, data: others, statusCode });
  };

  createStandaloneTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const payload = req.body as CreateTask;

    const { statusCode = null, ...others } = await this.taskService.createStandaloneTask(user, payload);
    genericResponse({ res, data: others, statusCode });
  };

  updateTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id, project_id } = req.params;
    const payload = req.body as Partial<CreateTask>;

    const { statusCode = null, ...others } = await this.taskService.updateTask(user, task_id, project_id, payload);
    genericResponse({ res, data: others, statusCode });
  };

  getTaskById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, task_id } = req.params;

    const { statusCode = null, ...others } = await this.taskService.getTaskById(user, user.company_id, project_id, task_id);
    genericResponse({ res, data: others, statusCode });
  };

  getAllTasks = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { project_id = null, context, ...otherQueries } = req.query;
    const user = req.user as UserModelType;

    const query = { ...otherQueries, ...(context ? { context } : {}) };
    const { statusCode = null, ...others } = await this.taskService.getAllTask(user, project_id as string | null, query);
    genericResponse({ res, data: others, statusCode });
  };

  getMyAssignedTaskCount = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { statusCode = null, ...others } = await this.taskService.getMyAssignedIncompleteTaskCount(user);
    genericResponse({ res, data: others, statusCode });
  };

  deleteTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, task_id } = req.params;

    const { statusCode = null, ...others } = await this.taskService.deleteTask(user.company_id, project_id, task_id);
    genericResponse({ res, data: others, statusCode });
  };

  deleteStandaloneTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id } = req.params;

    const { statusCode = null, ...others } = await this.taskService.deleteStandaloneTask(user.company_id, task_id);
    genericResponse({ res, data: others, statusCode });
  };

  deleteTaskAttachment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id, attachment_id } = req.params;

    const { statusCode = null, ...others } = await this.taskService.deleteTaskAttachment(user, task_id, attachment_id);
    genericResponse({ res, data: others, statusCode });
  };

  createTaskComment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, task_id } = req.params;
    const { content } = req.body;

    const { statusCode = null, ...others } = await this.taskCommentService.createComment(user, task_id, project_id, content);
    genericResponse({ res, data: others, statusCode });
  };

  createStandaloneTaskComment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id } = req.params;
    const { content } = req.body;

    const { statusCode = null, ...others } = await this.taskCommentService.createStandaloneComment(user, task_id, content);
    genericResponse({ res, data: others, statusCode });
  };

  getTaskComments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, task_id } = req.params;

    const { statusCode = null, ...others } = await this.taskCommentService.getComments(user.company_id, task_id, project_id);
    genericResponse({ res, data: others, statusCode });
  };

  getStandaloneTaskComments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id } = req.params;

    const { statusCode = null, ...others } = await this.taskCommentService.getStandaloneComments(user.company_id, task_id);
    genericResponse({ res, data: others, statusCode });
  };

  deleteTaskComment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { comment_id } = req.params;

    const { statusCode = null, ...others } = await this.taskCommentService.deleteComment(user, comment_id);
    genericResponse({ res, data: others, statusCode });
  };

  deleteStandaloneTaskComment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { comment_id } = req.params;

    const { statusCode = null, ...others } = await this.taskCommentService.deleteComment(user, comment_id);
    genericResponse({ res, data: others, statusCode });
  };

  getTaskActivity = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id } = req.params;

    try {
      const entries = await TaskActivityLog.query().where({ task_id, company_id: user.company_id }).withGraphFetched('user').orderBy('created_at', 'asc');

      genericResponse({ res, data: { status: true, message: 'Activity log retrieved', data: entries } });
    } catch (error) {
      genericResponse({ res, data: { status: false, message: 'Failed to fetch activity log' } });
    }
  };

  updateSigningStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id, project_id } = req.params;
    const { signing_status } = req.body;

    const { statusCode = null, ...others } = await this.taskService.updateSigningStatus(user, task_id, project_id, signing_status);
    genericResponse({ res, data: others, statusCode });
  };

  updateTaskStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id, project_id } = req.params;
    const { status } = req.body;

    const { statusCode = null, ...others } = await this.taskService.updateTask(user, task_id, project_id, { status });
    genericResponse({ res, data: others, statusCode });
  };

  updateStandaloneTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id } = req.params;
    const payload = req.body;

    const { statusCode = null, ...others } = await this.taskService.updateStandaloneTask(user, task_id, payload);
    genericResponse({ res, data: others, statusCode });
  };

  updateStandaloneTaskStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { task_id } = req.params;
    const { status } = req.body;

    const { statusCode = null, ...others } = await this.taskService.updateStandaloneTaskStatus(user, task_id, status);
    genericResponse({ res, data: others, statusCode });
  };

  createNote = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id } = req.params;
    const payload = req.body as CreateNote;

    const { statusCode = null, ...others } = await this.noteService.createNote(user, project_id, payload);
    genericResponse({ res, data: others, statusCode });
  };

  toggleNotePin = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, note_id } = req.params;
    const { is_pinned } = req.body as Pick<CreateNote, 'is_pinned'>;

    const { statusCode = null, ...others } = await this.noteService.toggleNotePinStatus(user, project_id, note_id, !!is_pinned);
    genericResponse({ res, data: others, statusCode });
  };

  setNoteVisibility = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, note_id } = req.params;
    const { is_visible_to_client } = req.body as { is_visible_to_client?: unknown };

    if (typeof is_visible_to_client !== 'boolean') {
      genericResponse({ res, data: { status: false, message: 'is_visible_to_client must be true or false' }, statusCode: StatusCodes.BAD_REQUEST });
      return;
    }

    const { statusCode = null, ...others } = await this.noteService.setNoteVisibility(user, project_id, note_id, is_visible_to_client);
    genericResponse({ res, data: others, statusCode });
  };

  getAllNotes = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id } = req.params;

    const { statusCode = null, ...others } = await this.noteService.getAllNotes(project_id, user.company_id, user.id, isClientRole(user.role));
    genericResponse({ res, data: others, statusCode });
  };

  getNoteDetails = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, note_id } = req.params;

    const { statusCode = null, ...others } = await this.noteService.getNoteDetails(project_id, user.company_id, note_id, isClientRole(user.role));
    genericResponse({ res, data: others, statusCode });
  };

  // Comments endpoints
  createComment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, note_id } = req.params;
    const payload = req.body as CreateComment;

    const { statusCode = null, ...others } = await this.noteService.createComment(user, project_id, note_id, payload);
    genericResponse({ res, data: others, statusCode });
  };

  getNoteComments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, note_id } = req.params;

    const { statusCode = null, ...others } = await this.noteService.getNoteComments(user, project_id, note_id);
    genericResponse({ res, data: others, statusCode });
  };

  deleteComment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;
    const { project_id, note_id, comment_id } = req.params;

    const { statusCode = null, ...others } = await this.noteService.deleteComment(user, project_id, note_id, comment_id);
    genericResponse({ res, data: others, statusCode });
  };

  projectMetrics = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = req.user as UserModelType;

    const { statusCode = null, ...others } = await this.metricsService.getDashboardMetrics(user.company_id);
    genericResponse({ res, data: others, statusCode });
  };
}
