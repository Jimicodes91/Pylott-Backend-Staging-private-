import { container, injectable } from 'tsyringe';
import { Request, Response } from 'express';
import { UserService } from './services/user.service';
import { errorResponse, successResponse } from '@/shared/utils/api-response';
import { StatusCodes } from 'http-status-codes';
import { isPlatformAdmin } from '@/shared/middlewares/guard.middleware';
import { canAssignRole, canManageMember, roleNotAssignableMessage } from '@/shared/utils/role-policy';
import { ROLES_ALLOWED_IN_ADD_USER, UserRoles } from '@/shared/enums';
import { UserCompanyRepository } from '@/repositories';

@injectable()
export class UserController {
  constructor(private readonly userService: UserService) {}

  public getUser = async (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      if (!userId) {
        return errorResponse(res, 'User ID is required');
      }

      const user: any = await this.userService.getUser(userId);
      const caller = (req as any).user;
      const allowed = caller.id === user?.id || (caller.company_id && caller.company_id === user?.company_id) || isPlatformAdmin(caller);
      if (!allowed) {
        return errorResponse(res, 'User not found', undefined, StatusCodes.NOT_FOUND);
      }
      return successResponse(res, 'User fetched successfully', user);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public updateProfile = async (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      const updateData = req.body;
      // If a file was uploaded, convert it to base64 and set as pfp
      const file = (req as any).file;
      if (file) {
        const base64 = file.buffer.toString('base64');
        updateData.pfp = `data:${file.mimetype};base64,${base64}`;
      }

      if (!userId) {
        return errorResponse(res, 'User ID is required');
      }

      const updatedUser = await this.userService.updateUserProfile(userId, updateData);
      return successResponse(res, 'Profile updated successfully', updatedUser);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public addUserToCompany = async (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      const { companyId, role } = req.body;
      const adminId = (req as any).user.id; // The admin who is adding the user

      if (!userId || !companyId || !role) {
        return errorResponse(res, 'User ID, Company ID, and Role are required');
      }

      // Validate role
      if (!Object.values(UserRoles).includes(role)) {
        return errorResponse(res, 'Invalid role specified');
      }
      if (!ROLES_ALLOWED_IN_ADD_USER.includes(role as UserRoles)) {
        return errorResponse(res, 'Only Admin and Consultant can be added here. Client creation is done from Contacts.', undefined, StatusCodes.BAD_REQUEST);
      }

      const caller = (req as any).user;
      if (!canAssignRole(caller.role, role)) {
        return errorResponse(res, roleNotAssignableMessage(caller.role, role), undefined, StatusCodes.FORBIDDEN);
      }
      if (caller.company_id !== companyId && !isPlatformAdmin(caller)) {
        return errorResponse(res, 'You can only add users to your own workspace', undefined, StatusCodes.FORBIDDEN);
      }

      const result = await this.userService.addUserToCompany(userId, companyId, role, adminId);
      return successResponse(res, 'User added to company successfully', result);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public getUserCompanies = async (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      if (!userId) {
        return errorResponse(res, 'User ID is required');
      }

      const userCompanies = await this.userService.getUserCompanies(userId);
      return successResponse(res, 'User companies fetched successfully', userCompanies);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public removeUserFromCompany = async (req: Request, res: Response) => {
    try {
      const { userId, companyId } = req.params;
      if (!userId || !companyId) {
        return errorResponse(res, 'User ID and Company ID are required');
      }

      // The owner or an admin removes members; the owner can never be removed, and nobody removes themselves.
      const caller = (req as any).user;
      const membership: any = await container.resolve(UserCompanyRepository).getUserCompany(userId, companyId);
      if (!isPlatformAdmin(caller) && (caller.id === userId || !canManageMember(caller.role, membership?.role))) {
        return errorResponse(res, 'You cannot remove this member (the owner and your own account cannot be removed)', undefined, StatusCodes.FORBIDDEN);
      }

      const result = await this.userService.removeUserFromCompany(userId, companyId);
      return successResponse(res, 'User removed from company successfully', result);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };
}
