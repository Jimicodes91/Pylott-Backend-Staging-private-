import 'dotenv/config';
import * as process from 'process';

import { requiredBootTimeEnvs } from '../shared/constants/env.constants';

export const app = {
  url: process.env.BASE_PATH || '',
  port: process.env.PORT || 5000,
  env: process.env.NODE_ENV || 'development',
  name: process.env.APP_NAME || 'Pylott',
  email: process.env.APP_EMAIL || 'ava@pylott.io',
};

// Process 1,000 Jobs every 2 seconds
export const queueConfig = {
  max: 1000,
  duration: 2,
};

export const database = {
  knex: {
    client: process.env.DB_CLIENT || 'mysql2',
    connection: {
      database: process.env.DB_DATABASE,
      user: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      port: Number(process.env.DB_PORT),
      host: process.env.DB_HOST,
      charset: 'utf8mb4',
      ...(process.env.DB_SSL === 'true' && { ssl: { rejectUnauthorized: false } }),
    },
    pool: {
      min: 2,
      max: 10,
    },
    migrations: {
      tableName: 'knex_migrations',
      directory: './migrations',
      extension: 'ts',
    },
    debug: false,
  },
};

export const redis = {
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  port: process.env.REDIS_PORT,
  host: process.env.REDIS_HOST,
  password: process.env.REDIS_PASSWORD,
};

export const mail = {
  sendgrid: {
    api_key: process.env.SENDGRID_API_KEY,
  },
  smtp: {
    user: process.env.SMTP_USERNAME,
    pass: process.env.SMTP_PASSWORD,
    port: Number(process.env.SMTP_PORT),
    host: process.env.SMTP_HOST,
    secure: false,
    sender: process.env.SMTP_SENDER,
  },
  nodemailer: {
    user: process.env.NODEMAILER_USER,
    pass: process.env.NODEMAILER_PASSWORD,
    mail: process.env.NODEMAILER_MAIL || 'gmail',
    host: process.env.NODEMAILER_HOST || 'smtp.gmail.com',
    secure: false,
    port: process.env.NODEMAILER_PORT || 465,
  },
};
export const CLOUDINARY_CONFIG = {
  CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  API_KEY: process.env.CLOUDINARY_API_KEY,
  API_SECRET: process.env.CLOUDINARY_API_SECRET,
};
const isLocalEnv = ['development', 'test'].includes(process.env.NODE_ENV || 'development');

/**
 * JWT signing secret. Required outside local development: a hard-coded fallback would let anyone
 * who has seen the source code forge login tokens. Locally, a random secret is generated per process
 * (tokens stop working after a restart) unless JWT_SECRET is set in .env.
 */
export const JWT_SECRET_KEY: string = (() => {
  if (process.env.JWT_SECRET) {
    if (process.env.JWT_SECRET.length < 32) console.warn('⚠️  JWT_SECRET is shorter than 32 characters — use a longer random value');
    return process.env.JWT_SECRET;
  }
  if (!isLocalEnv) {
    throw new Error('JWT_SECRET must be set when NODE_ENV is not development/test');
  }
  console.warn('⚠️  JWT_SECRET is not set — using a random development-only secret');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('crypto').randomBytes(48).toString('hex');
})();

export const storage = {
  cloudinary: {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  },
};

/**
 * Document upload hardening config (Wave 1).
 * All values have safe defaults so the hardening is active out of the box.
 * MAY-COST features (signing, malware scanning) are inert by default.
 */
export const documentUpload = {
  // Allowed MIME types for uploaded files, validated by content (magic bytes).
  allowedMimeTypes: (process.env.ALLOWED_DOC_MIME_TYPES || 'application/pdf,image/png,image/jpeg')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean),
  // Max decoded file size in bytes (default 7 MB). Independent of body-parser limit.
  maxFileBytes: Number(process.env.MAX_DOC_FILE_BYTES) || 7 * 1024 * 1024,
  // Wave 2 (MAY COST) — off by default.
  signedUrlEnabled: process.env.SIGNED_URL_ENABLED === 'true',
  signedUrlTtlSeconds: Number(process.env.SIGNED_URL_TTL_SECONDS) || 300,
  // Wave 2 (MAY COST) — 'noop' | 'clamav' | 'api'. Default noop = no scanning cost.
  scannerProvider: process.env.SCANNER_PROVIDER || 'noop',
};

export const FRONTEND_URL = process.env.FRONTEND_URL || 'https://pylott-staging-frontend.onrender.com';

export const TOKEN_EXPIRATION_MS = 5 * 60 * 60 * 1000; // 5 hours
export const PASSWORD_RESET_TOKEN_LENGTH = 32;
export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
export const TEMP_PASSWORD_LENGTH = 8;
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '653485325620-j99cl2a2c48054rr4725ot7ub9j8mb85.apps.g';
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

export const calender = {
  api_key: process.env.CALCOM_API_KEY ?? 'https://api.cal.com/v2',
  base_url: process.env.CALCOM_API_BASE_URL,
};

/**
 * Configures the environment variables for the application and throws an error if
 * any required environment variables are missing.
 */
export const validateEnvs = () => {
  const missingRequiredEnvsHandler = (accNullEnvs, currEnv) => {
    const currEnvSet = process.env[currEnv.toUpperCase()];
    return currEnvSet ? accNullEnvs : [...accNullEnvs, currEnv.toUpperCase()];
  };

  const nullEnvKeys = requiredBootTimeEnvs.reduce(missingRequiredEnvsHandler, []);

  const concatenatedMissingEnvs = nullEnvKeys.join(', ');

  const errMsg = `The following required env variable(s) are missing: ${concatenatedMissingEnvs}`;

  if (nullEnvKeys.length) throw new Error(errMsg);
};
