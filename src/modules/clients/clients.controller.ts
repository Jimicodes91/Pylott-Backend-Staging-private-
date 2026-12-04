// invite client
// create client
// add to project
// client view

import { Response, Request } from 'express';
import { injectable } from 'tsyringe';
import { errorResponse, successResponse } from '@/shared/utils/api-response';
import { ClientService } from './client.service';
import { StatusCodes } from 'http-status-codes';

@injectable()
export class ClientController {
  constructor(private readonly clientService: ClientService) {}

  public getClientDetails = async (req: Request, res: Response) => {
    try {
      const clientId = req.params.id;
      if (!clientId) return errorResponse(res, 'Client ID required');

      const details = await this.clientService.getClientDetails((req as any).user.company_id, clientId);
      return successResponse(res, 'Client details retrieved', details);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };
  public getTopClients = async (req: Request, res: Response) => {
    try {
      // Always the caller's own company, whatever the URL says (security review X7).
      const companyId = (req as any).user.company_id;
      if (!companyId) return errorResponse(res, 'Company ID required');

      const clients = await this.clientService.getTopClients(companyId);
      return successResponse(res, 'Top clients retrieved', clients);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };
  public getClientById = async (req: Request, res: Response) => {
    try {
      const clientId = req.params.id;
      if (!clientId) return errorResponse(res, 'Client ID required');

      const client = await this.clientService.getClientById((req as any).user.company_id, clientId);
      return successResponse(res, 'Client retrieved', client);
    } catch (error: any) {
      return errorResponse(res, error.message, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
  };
}
