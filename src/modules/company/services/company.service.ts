import { CompanyRepository, UserCompanyRepository, UserRepository } from '@/repositories';
import { SubscriptionRepository } from '@/repositories/subscription.repository';
import { CompanySignupData } from '@/shared/interface/company';
import HttpError from '@/shared/utils/errorHandler';
import { container, inject, injectable } from 'tsyringe';
import { AUDIT_TRAIL_ACTION, UserRoles } from '@/shared/enums';
import { AuditTrailService } from '@/modules/audit_trail/services/audit_trail.service';

@injectable()
export class CompanyService {
  constructor(
    @inject(CompanyRepository) private companyRepository: CompanyRepository,
    @inject(UserRepository) private userRepository: UserRepository,
    @inject(SubscriptionRepository) private subscriptionRepository: SubscriptionRepository,
    private readonly auditTrailService: AuditTrailService,
  ) {}

  public async createCompany(data: CompanySignupData, adminId: string) {
    try {
      // Add the admin ID to the company data
      if (!adminId) {
        throw new HttpError('Admin Id is required', 500);
      }

      // Handle state field - convert empty string to null or remove it
      const companyData: any = {
        ...data,
        admin_id: adminId,
        is_active: true, // Default to active
      };

      // If state is an empty string, set it to null or remove it
      if (companyData.state === '') {
        delete companyData.state;
      }

      // One organisation per owner: someone already active in an organisation can't create another here.
      const userCompanyRepository = container.resolve(UserCompanyRepository);
      const activeMemberships = await userCompanyRepository.getUserCompanies(adminId);
      if (activeMemberships.length > 0) {
        throw new HttpError('You already belong to an organisation', 400);
      }

      // Create the company in the database; its creator becomes the owner (super_admin) through a
      // membership row, which is what every permission check reads.
      const company = await this.companyRepository.create(companyData);
      await this.userRepository.update({ id: adminId }, { company_id: company.id, role: UserRoles.SUPER_ADMIN });
      await userCompanyRepository.addUserToCompany(adminId, company.id, UserRoles.SUPER_ADMIN);

      // Log company creation activity
      this.auditTrailService.createEvent(
        AUDIT_TRAIL_ACTION.COMPANY_CREATED,
        {
          user_id: adminId,
          company_id: company.id,
          description: 'Company created',
          entity_description: `Company ${company.name} was created`,
          entity_id: company.id,
        },
        '',
      );

      return company;
    } catch (error: any) {
      console.log(error);
      throw new HttpError(error.message || 'Failed to create company', error.statusCode || 500);
    }
  }

  public async getCompanySubscription(companyId: string) {
    try {
      if (!companyId) {
        throw new HttpError('Company ID is required', 400);
      }

      // Get the subscription with plan details
      const subscription = await this.subscriptionRepository.getActiveSubscriptionByCompanyId(companyId);

      if (!subscription) {
        throw new HttpError('No active subscription found for this company', 404);
      }

      // Get active users count for the company
      const activeUsersCount = await this.userRepository.getActiveUserCountByCompanyId(companyId);

      // Calculate pricing
      let totalMonthlyPrice = subscription.planDetails?.price || 0;

      if (subscription.planDetails?.price_per_seat) {
        totalMonthlyPrice = (subscription.planDetails.price || 0) * activeUsersCount;
      }

      return {
        subscription: {
          id: subscription.id,
          plan: subscription.plan,
          status: subscription.status,
          current_period_start: subscription.current_period_start,
          current_period_end: subscription.current_period_end,
          cancel_at_period_end: subscription.cancel_at_period_end,
        },
        planDetails: {
          name: subscription.planDetails?.name,
          display_name: subscription.planDetails?.display_name,
          price: subscription.planDetails?.price,
          price_per_seat: subscription.planDetails?.price_per_seat,
          currency: subscription.planDetails?.currency || 'USD',
          features: subscription.planDetails?.features,
          is_active: subscription.planDetails?.is_active,
        },
        usage: {
          active_users_count: activeUsersCount,
          price_per_seat: subscription.planDetails?.price || 0,
          total_monthly_price: totalMonthlyPrice,
        },
      };
    } catch (error: any) {
      console.error('Error getting company subscription:', error);
      throw new HttpError(error.message || 'Failed to get company subscription', error.statusCode || 500);
    }
  }

  public async updateCompany(companyId: string, updateData: any, userId: string) {
    try {
      // Check if company exists
      const existingCompany = await this.companyRepository.getById(companyId);
      if (!existingCompany) {
        throw new HttpError('Company not found', 404);
      }

      // Check if user has permission to update this company
      const user = await this.userRepository.getById(userId);
      if (!user) {
        throw new HttpError('User not found', 404);
      }

      // Only company admin or system admin can update company details
      if (user.role !== UserRoles.ADMIN && user.role !== UserRoles.SUPER_ADMIN && user.company_id !== companyId) {
        throw new HttpError('You do not have permission to update this company', 403);
      }

      // Update the company
      await this.companyRepository.update({ id: companyId }, updateData);

      // Get the updated company
      const updatedCompany = await this.companyRepository.getById(companyId);

      // Log company update activity
      this.auditTrailService.createEvent(
        AUDIT_TRAIL_ACTION.COMPANY_UPDATED,
        {
          user_id: userId,
          company_id: companyId,
          description: 'Company details updated',
          entity_description: `${user.name} updated company details`,
          entity_id: companyId,
        },
        '',
      );

      return updatedCompany;
    } catch (error: any) {
      throw new HttpError(error.message || 'Failed to update company', error.statusCode || 500);
    }
  }
}
