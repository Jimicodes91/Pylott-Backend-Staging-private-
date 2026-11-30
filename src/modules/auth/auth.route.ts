import { container } from 'tsyringe';

import { Server } from '@/shared/types/http.type';
import { AuthController } from './auth.controller';
import { schemaValidator } from '@/shared/middlewares/validator.middleware';
import {
  addClientValidator,
  adminSignupValidationRule,
  completeRegistrationValidationRule,
  emailValidationRule,
  inviteEmailValidator,
  loginValidationRule,
  resetPasswordValidationRule,
  setPasswordWithTokenValidator,
  signUpCompanyAdminValidator,
  updatePasswordValidatorRule,
  workspaceSignupValidator,
} from '@/shared/validations/auth';
import { authenticateUser, authorizeRole } from '@/shared/middlewares/guard.middleware';
import { loginRateLimit, otpRateLimit, passwordResetRateLimit } from '@/shared/middlewares/rate-limit.middleware';
import { UserRoles } from '@/shared/enums';

const authController = container.resolve(AuthController);

export const authRoutes = (prefix: string, server: Server) => {
  server.post(`${prefix}/admin-signup`, schemaValidator(adminSignupValidationRule), authController.signUpAdmin);

  server.post(`${prefix}/company-admin-signup`, schemaValidator(signUpCompanyAdminValidator), authController.signUpCompanyAdmin);

  server.post(`${prefix}/signup`, schemaValidator(workspaceSignupValidator), authController.signUpWorkspace);

  server.post(`${prefix}/send-otp`, otpRateLimit, authController.sendOtp);
  server.post(`${prefix}/verify-otp`, otpRateLimit, authController.verifyOtp);

  server.post(`${prefix}/login`, loginRateLimit, schemaValidator(loginValidationRule), authController.signIn);

  server.post(`${prefix}/verify`, otpRateLimit, authController.verifyEmail);

  server.post(`${prefix}/resend-verification`, otpRateLimit, schemaValidator(emailValidationRule), authController.resendVerificationEmail);

  server.post(`${prefix}/forgot-password`, passwordResetRateLimit, schemaValidator(emailValidationRule), authController.forgotPassword);

  server.post(`${prefix}/reset-password`, passwordResetRateLimit, schemaValidator(resetPasswordValidationRule), authController.resetPassword);

  server.post(`${prefix}/send-invite`, authenticateUser, authController.sendInvite);

  server.post(`${prefix}/contacts/:contactId/send-invite`, authenticateUser, authController.sendContactInvite);

  server.post(`${prefix}/contacts/:contactId/uninvite`, authenticateUser, authController.uninviteContact);

  server.get(`${prefix}/client-invite-requests/pending`, authenticateUser, authController.getPendingClientInviteRequests);
  server.post(`${prefix}/client-invite-requests/:requestId/approve`, authenticateUser, authController.approveClientInviteRequest);
  server.post(`${prefix}/client-invite-requests/:requestId/reject`, authenticateUser, authController.rejectClientInviteRequest);

  server.patch(`${prefix}/users/:userId/client-invite-permissions`, authenticateUser, authController.updateUserClientInvitePermissions);

  server.post(`${prefix}/invite-admin`, authenticateUser, schemaValidator(inviteEmailValidator), authController.inviteAdmin);
  server.post(`${prefix}/invite-consultant`, authenticateUser, schemaValidator(inviteEmailValidator), authController.inviteConsultant);

  server.patch(`${prefix}/users/:userId/deactivate`, authenticateUser, authController.deactivateUser);
  server.patch(`${prefix}/users/:userId/reactivate`, authenticateUser, authController.reactivateUser);
  server.post(`${prefix}/set-password`, schemaValidator(setPasswordWithTokenValidator), authController.setPasswordWithToken);

  server.post(`${prefix}/invite-existing-user`, authenticateUser, authController.inviteExistingUser);

  server.post(`${prefix}/complete-registration`, schemaValidator(completeRegistrationValidationRule), authController.completeRegistration);

  server.post(`${prefix}/add-client`, authenticateUser, authorizeRole([UserRoles.ADMIN, UserRoles.CONSULTANT]), schemaValidator(addClientValidator), authController.addClient);

  server.post(`${prefix}/update-password`, authenticateUser, loginRateLimit, schemaValidator(updatePasswordValidatorRule), authController.updatePassword);

  server.post(`${prefix}/switch-organization`, authenticateUser, authController.switchOrganization);

  server.get(`${prefix}/companies/:companyId/users`, authenticateUser, authController.getCompanyUsersWithStatus);

  server.post(`${prefix}/resend-invitation`, authenticateUser, authController.resendInvitation);

  server.post(`${prefix}/logout`, authenticateUser, authController.logout);

  server.get(`${prefix}/auth/google`, authController.getGoogleAuthURL);
  server.get(`${prefix}/auth/google/callback`, authController.googleAuthCallback);
};
