import Objection, { ModelObject } from 'objection';

import { UserRoles } from '@/shared/enums';
import { ModelsRelationMapping } from '@/shared/types/models.type';
import BaseModel from './base.model';
import { UserCompany } from './user_company.model';

export class User extends BaseModel {
  static tableName = 'users';

  email: string;
  pfp?: string;
  password: string;
  name?: string;
  phone_number?: string;
  otp?: string;
  otp_expires?: number;
  role?: UserRoles;
  company_id?: string;
  is_blocked?: boolean;
  is_verified?: boolean;
  timezone?: string;
  language?: string;
  currency?: string;
  is_active?: boolean;
  last_login?: Date;
  verification_token?: string;
  token_expires?: number;
  googleId?: string;
  refresh_token?: string; // Add this to your User model
  refresh_token_expires?: number; // Optional: Add expiry for refresh tokens
  password_setup_token?: string;
  login_count?: number;
  password_setup_token_expires?: number;

  company: any;
  userCompanies: UserCompany[];

  /** Fields that must never leave the API, whatever endpoint returns a user (including nested graphs). */
  static readonly hiddenFields = [
    'password',
    'otp',
    'otp_expires',
    'verification_token',
    'token_expires',
    'refresh_token',
    'refresh_token_expires',
    'password_setup_token',
    'password_setup_token_expires',
  ];

  $formatJson(json: Objection.Pojo): Objection.Pojo {
    const formatted = super.$formatJson(json);
    for (const field of User.hiddenFields) delete formatted[field];
    return formatted;
  }

  static get relationMappings() {
    return {
      company: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: require('./company.model').Company,
        join: {
          from: 'users.company_id',
          to: 'companies.id',
        },
      },
      userCompanies: {
        relation: BaseModel.HasManyRelation,
        modelClass: require('./user_company.model').UserCompany,
        join: {
          from: 'users.id',
          to: 'user_companies.user_id',
        },
      },
    };
  }
}

export type UserModelType = ModelObject<User>;
