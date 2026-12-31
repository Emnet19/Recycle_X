import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { passwordResetService } from './password-reset.service';
import { emailVerificationService } from './email-verification.service';
import { ApiResponse } from '../../shared/utils/api-response';

function extractRequestMeta(req: Request) {
  return {
    ipAddress: req.ip ?? req.socket.remoteAddress,
    userAgent: req.get('user-agent'),
  };
}

export class AuthController {
  async requestPasswordReset(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await passwordResetService.requestReset(
        req.body.email as string,
        extractRequestMeta(req)
      );
      ApiResponse.success(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  async resendEmailVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await emailVerificationService.requestVerification(
        req.body.email as string,
        extractRequestMeta(req)
      );
      ApiResponse.success(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await emailVerificationService.verifyEmail(
        req.body.token as string,
        extractRequestMeta(req)
      );
      ApiResponse.success(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  async validatePasswordResetToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await passwordResetService.validateToken(
        req.body.token as string,
        extractRequestMeta(req)
      );
      ApiResponse.success(res, result, 'Password-reset token is valid.');
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await passwordResetService.resetPassword(
        req.body.token as string,
        req.body.newPassword as string,
        extractRequestMeta(req)
      );
      ApiResponse.success(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.register(req.body, extractRequestMeta(req));
      const message = result.requiresEmailVerification
        ? result.requiresApproval
          ? 'Account registered successfully. Verify your email; administrator approval is still required before access is granted.'
          : 'Account registered successfully. Please verify your email address before logging in.'
        : result.requiresApproval
        ? 'Account registered successfully and is pending administrator approval.'
        : 'Account created successfully. Welcome to RecycleX!';
      ApiResponse.created(res, result, message);
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.login(req.body, extractRequestMeta(req));
      ApiResponse.success(res, result, 'Login successful.');
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tokens = await authService.refreshToken(
        req.body.refreshToken as string,
        extractRequestMeta(req)
      );
      ApiResponse.success(res, { tokens }, 'Tokens rotated successfully.');
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user) {
        const refreshToken = req.body?.refreshToken as string | undefined;
        await authService.logout(req.user.id, refreshToken, extractRequestMeta(req));
      }
      ApiResponse.noContent(res);
    } catch (error) {
      next(error);
    }
  }

  async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await authService.getMe(req.user!.id);
      ApiResponse.success(res, user, 'Authenticated user info.');
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
