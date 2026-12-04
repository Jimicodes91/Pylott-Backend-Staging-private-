import { injectable } from 'tsyringe';

import { Client, ClientModelType } from '@/models/client.model';
import BaseRepository from './base.repository';

@injectable()
export class ClientRepository extends BaseRepository<ClientModelType, Client> {
  constructor() {
    super(Client);
  }

  public async getClientWithDetails(companyId: string, clientId: string) {
    return this.model.query().findById(clientId).where({ company_id: companyId }).whereNull('deleted_at').withGraphFetched('[user, projects]');
  }

  public async getClientsWhereIn(clientIds: [string]) {
    return this.model.query().whereIn('id', clientIds).whereNull('deleted_at').withGraphFetched('[user]');
  }

  public async getTopClients(companyId: string) {
    return this.model.query().where({ company_id: companyId }).whereNull('deleted_at').withGraphFetched('[user, projects]').orderBy('projects.length', 'desc').limit(10);
  }
  public async getClientById(companyId: string, userId: string) {
    return this.model.query().where({ user_id: userId, company_id: companyId }).whereNull('deleted_at').withGraphFetched('[user]');
  }
}
