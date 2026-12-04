import { NextFunction, Request, Response } from 'express';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { StatusCodes } from 'http-status-codes';

import { errorResponse } from '../utils/api-response';

/**
 * Brute-force protection for unauthenticated auth endpoints (login, OTP, password reset).
 * Limits are counted per IP and, when the body carries an email, per email as well, so one
 * attacker can't spread guesses over many accounts or many IPs at one account.
 *
 * In-memory: each server instance keeps its own counters. Move to RateLimiterRedis if the
 * backend runs on more than one instance.
 */
const buildLimiter = (points: number, durationSeconds: number) => {
  const byIp = new RateLimiterMemory({ points, duration: durationSeconds });
  const byEmail = new RateLimiterMemory({ points, duration: durationSeconds });

  return async (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : undefined;

    try {
      await byIp.consume(ip);
      if (email) await byEmail.consume(email);
      return next();
    } catch (rejection: any) {
      const retryAfter = Math.ceil((rejection?.msBeforeNext ?? durationSeconds * 1000) / 1000);
      res.set('Retry-After', String(retryAfter));
      return errorResponse(res, 'Too many attempts. Please wait and try again.', {}, StatusCodes.TOO_MANY_REQUESTS);
    }
  };
};

/** Login: 10 attempts per 15 minutes */
export const loginRateLimit = buildLimiter(10, 15 * 60);

/** OTP verification and resend: 5 attempts per 15 minutes */
export const otpRateLimit = buildLimiter(5, 15 * 60);

/** Forgot / reset password: 5 requests per hour */
export const passwordResetRateLimit = buildLimiter(5, 60 * 60);
