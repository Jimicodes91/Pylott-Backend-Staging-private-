import { injectable } from 'tsyringe';

import BaseRepository from './base.repository';

import { Documents, DocumentsModelType } from '@/models/documents.model';

@injectable()
export class DocumentsRepository extends BaseRepository<DocumentsModelType, Documents> {
  constructor() {
    super(Documents);
  }

  async getDocumentAndAttachments(project_id: string, document_id: string, company_id?: string) {
    const where: Record<string, unknown> = { project_id, id: document_id, deleted_at: null };
    // Scope by tenant when provided so a document cannot be read across companies.
    if (company_id) where.company_id = company_id;

    return await this.model
      .query()
      .where(where)
      .first()
      .withGraphFetched('attachments')
      .modifyGraph('attachments', (qb) => {
        qb.whereNull('attachments.deleted_at');
      });
  }

  async getAllDocumentsAndAttachment(company_id: string, project_id: string, others: Partial<DocumentsModelType> = {}, is_client = false) {
    // Always scoped to the caller's company (security review X2).
    let qb = this.model.query().where({ company_id, project_id, deleted_at: null, ...others });

    // Clients only ever see documents marked visible to them. This used to be skipped whenever the
    // workspace's "clients can view documents" setting was off, which showed clients everything (I4).
    if (is_client) {
      qb = qb.where('is_visible_to_client', true);
    }

    return await qb.withGraphFetched('attachments').modifyGraph('attachments', (qb) => {
      qb.whereNull('attachments.deleted_at');
    });
  }
}
