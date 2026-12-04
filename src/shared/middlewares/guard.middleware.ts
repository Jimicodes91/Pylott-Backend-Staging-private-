import { container } from 'tsyringe';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

import HttpError from '../utils/errorHandler';
import { UserRoles } from '../enums';
import { CustomRequest, UserPayload } from '../interface';
import { UserRepository } from '@/repositories';
import { JWT_SECRET_KEY } from '@/config/env';

const userRepo = container.resolve(UserRepository);

// Fixed middleware with no return value
export const authenticateUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // Get the token from the Authorization header
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return next(new HttpError('Access denied. No token provided.', 401));
    }

    // Verify the token
    const decoded = jwt.verify(token, JWT_SECRET_KEY as string) as {
      email: string;
      role: string;
      _id: any;
      userId: string;
    };

    const user = await userRepo.findOne({ email: decoded.email, deleted_at: null });

    if (!user) {
      return next(new HttpError('User not found.', 404));
    }

    (req as any).user = { ...decoded, ...user };

    return next();
  } catch (error: any) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new HttpError('Invalid or expired token', 401));
    }

    return next(new HttpError(error.message || 'Authentication failed', error.statusCode || 500));
  }
};

export const authorizeRole = (allowedRoles: UserRoles[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const userRole = (req as any).user.role;
      // SUPER_ADMIN (workspace owner) has access to all role-gated routes
      if (userRole === UserRoles.SUPER_ADMIN) {
        return next();
      }
      if (!userRole || !allowedRoles.includes(userRole as UserRoles)) {
        return next(new HttpError('Access denied. You do not have permission to access this resource.', 403));
      }
      return next();
    } catch (error: any) {
      return next(new HttpError(error.message || 'Authorization failed', error.statusCode || 500));
    }
  };
};

export const verifyJWT = (req: CustomRequest, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      return next(new HttpError('Authorization header missing! Provide authorization header', 401));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new HttpError('Token missing! Provide token', 401));
    }

    // Verify the token
    const decoded = jwt.verify(token, JWT_SECRET_KEY as string) as UserPayload;
    req.user = decoded;

    return next();
  } catch (error: any) {
    // Handle JWT errors
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new HttpError('Invalid token', 401));
    }

    // Handle other errors
    return next(new HttpError(error.message || 'Token verification failed', error.statusCode || 500));
  }
};

/**
 * Platform (Pylott staff) administrators.
 *
 * The `super_admin` role is ALSO given to every workspace owner at signup, so the role alone can't
 * tell a Pylott operator from a customer firm's owner. Until a dedicated platform role exists, a
 * platform admin is a super_admin whose email is listed in PLATFORM_ADMIN_EMAILS (comma-separated).
 * If the variable is unset, nobody can use the /admin (system admin) endpoints.
 */
const platformAdminEmails = (): string[] =>
  (process.env.PLATFORM_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const isPlatformAdmin = (user: any): boolean => !!user && user.role === UserRoles.SUPER_ADMIN && !!user.email && platformAdminEmails().includes(String(user.email).toLowerCase());

export const requirePlatformAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!isPlatformAdmin((req as any).user)) {
    return next(new HttpError('Access denied. Platform administrators only.', 403));
  }
  return next();
};

/**
 * Allows the request only when the company in `req.params[param]` is the caller's own workspace
 * (optionally restricted to some roles), or the caller is a platform admin.
 */
export const requireSameCompany = (param: string, allowedRoles?: UserRoles[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user;
    if (isPlatformAdmin(user)) return next();
    const sameCompany = !!user?.company_id && String(user.company_id) === String(req.params[param]);
    const roleOk = !allowedRoles || user?.role === UserRoles.SUPER_ADMIN || allowedRoles.includes(user?.role);
    if (!sameCompany || !roleOk) {
      return next(new HttpError('Access denied. You do not have permission to access this resource.', 403));
    }
    return next();
  };
};

/** Allows the request only when `req.params[param]` is the caller's own user id, or the caller is a platform admin. */
export const requireSelf = (param: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user;
    if (isPlatformAdmin(user) || (!!user?.id && String(user.id) === String(req.params[param]))) return next();
    return next(new HttpError('Access denied. You can only access your own account.', 403));
  };
};
