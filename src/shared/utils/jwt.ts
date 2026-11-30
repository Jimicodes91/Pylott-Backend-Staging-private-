import { randomBytes } from 'crypto';
import { JWT_SECRET_KEY } from '@/config/env';
import jwt from 'jsonwebtoken';

export const generateToken = (email: string, userId: any): string => {
  return jwt.sign({ email, id: userId }, JWT_SECRET_KEY, {
    expiresIn: '1d',
  });
};

export const generateRandomPassword = (): string => {
  return randomBytes(12).toString('base64url');
};
