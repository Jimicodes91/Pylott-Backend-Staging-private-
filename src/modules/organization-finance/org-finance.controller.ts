import { Response, Request } from 'express';
import { injectable, inject } from 'tsyringe';
import { errorResponse, successResponse } from '@/shared/utils/api-response';
import { OrgFinanceService } from './org-finance.service';
import { JwtPayload } from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import HttpError from '@/shared/utils/errorHandler';
import { isPlatformAdmin } from '@/shared/middlewares/guard.middleware';

@injectable()
export class OrgFinanceController {
  constructor(@inject(OrgFinanceService) private readonly orgFinanceService: OrgFinanceService) {}

  public getAllOrgFinance = async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 10;
      const user = (req as any).user;
      // Platform admins may look at another company; everyone else only sees their own workspace.
      const companyId = (isPlatformAdmin(user) && (req.query.companyId as string)) || user?.company_id;

      if (!companyId) {
        return errorResponse(res, 'Company ID is required', {}, StatusCodes.BAD_REQUEST);
      }

      const result = await this.orgFinanceService.getAllOrgFinance(page, pageSize, companyId);

      return successResponse(res, 'Org Finance records retrieved successfully', {
        org_finance: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public getOrgFinanceById = async (req: Request, res: Response) => {
    try {
      const orgFinance = await this.assertRecordInCallerCompany(req);
      return successResponse(res, 'Org Finance record retrieved successfully', orgFinance);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public createOrgFinance = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const orgFinance = await this.orgFinanceService.createOrgFinance(req.body, user);
      return successResponse(res, 'Org Finance record created successfully', orgFinance, 201);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };
  public searchOrgFinance = async (req: Request, res: Response) => {
    try {
      const query = req.query.query as string;
      const user = (req as any).user;
      // Platform admins may look at another company; everyone else only sees their own workspace.
      const companyId = (isPlatformAdmin(user) && (req.query.companyId as string)) || user?.company_id;
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 10;

      if (!companyId) {
        return errorResponse(res, 'Company ID is required', {}, StatusCodes.BAD_REQUEST);
      }

      const result = await this.orgFinanceService.searchOrgFinance(query, companyId, page, pageSize);

      return successResponse(res, 'Org Finance records retrieved successfully', {
        org_finance: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public updateOrgFinance = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      await this.assertRecordInCallerCompany(req);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { organization_id, ...changes } = req.body || {};
      const updatedOrgFinance = await this.orgFinanceService.updateOrgFinance(req.params.id, changes, user);
      return successResponse(res, 'Org Finance record updated successfully', updatedOrgFinance);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  public markAsPaid = async (req: JwtPayload, res: Response) => {
    try {
      const { amount_paid, payment_proof } = req.body;
      const paymentProofFile = req.file; // From multer (for file uploads)
      const paymentProofBase64 = payment_proof; // From JSON body (for base64 data)
      const user = (req as any).user;

      if (!amount_paid) {
        return errorResponse(res, 'error amount is required');
      }

      // Use file upload if available, otherwise use base64 data from JSON
      const paymentProof = paymentProofFile || paymentProofBase64;

      await this.assertRecordInCallerCompany(req as unknown as Request);
      const updatedOrgFinance = await this.orgFinanceService.markAsPaid(req.params.id, amount_paid, paymentProof, user);

      return successResponse(res, 'Org Finance marked as paid successfully', updatedOrgFinance);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };

  /** Loads the record in req.params.id and throws 404 unless it belongs to the caller's workspace. */
  private assertRecordInCallerCompany = async (req: Request) => {
    const user = (req as any).user;
    const record: any = await this.orgFinanceService.getOrgFinanceById(req.params.id);
    if (!record || (record.organization_id !== user?.company_id && !isPlatformAdmin(user))) {
      throw new HttpError('Org Finance record not found', StatusCodes.NOT_FOUND);
    }
    return record;
  };
}
