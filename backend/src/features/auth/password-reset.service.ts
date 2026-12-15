import crypto from 'crypto';
import { env } from '../../config/env.config';
import { logger } from '../../config/logger.config';
import { RefreshSessionModel } from './refresh-session.model';
import { PasswordResetTokenModel } from './password-reset-token.model';
import { PasswordSecurity } from '../../security/password.security';
import { UserModel } from '../users/user.model';
import { AccountStatus } from '../users/user.types';
import { AuditAction } from '../audit/audit-log.model';
import { auditService } from '../audit/audit.service';
import { AppError } from '../../shared/errors/app-error';
import { ErrorCode } from '../../constants/error-codes.constant';
import { HttpStatus } from '../../constants/http-status.constant';
import { emailService } from './email.service';
import { RequestMeta } from './auth.types';

const GENERIC_RESET_MESSAGE =
  'If an account exists for that email, password-reset instructions have been sent.';
const INVALID_RESET_TOKEN_MESSAGE = 'This password-reset link is invalid or has expired.';

function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createResetToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export class PasswordResetService {
  async requestReset(email: string, meta?: RequestMeta): Promise<{ message: string }> {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await UserModel.findOne({ email: normalizedEmail }).select('_id email status');

    // Always return the same public response. Account existence is never
    // disclosed to the requester.
    void auditService.log({
      action: AuditAction.PASSWORD_RESET_REQUESTED,
      ...(user && { targetId: user._id.toString(), targetModel: 'User' }),
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      success: true,
      metadata: { accountMatched: Boolean(user) },
    });

    if (!user) return { message: GENERIC_RESET_MESSAGE };

    const now = new Date();
    await PasswordResetTokenModel.updateMany(
      { userId: user._id, usedAt: null, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'SUPERSEDED' } }
    );

    const rawToken = createResetToken();
    const expiresAt = new Date(now.getTime() + env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000);
    await PasswordResetTokenModel.create({
      userId: user._id,
      tokenHash: hashResetToken(rawToken),
      expiresAt,
      requestedIp: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    const resetUrl = `${env.PASSWORD_RESET_URL}?token=${encodeURIComponent(rawToken)}`;
    try {
      await emailService.sendPasswordResetEmail({
        to: user.email,
        resetUrl,
        expiresInMinutes: env.PASSWORD_RESET_TOKEN_TTL_MINUTES,
      });
    } catch (error) {
      logger.error('Password reset email delivery failed:', error);
      void auditService.log({
        action: AuditAction.PASSWORD_RESET_DELIVERY_FAILED,
        actorId: user._id.toString(),
        targetId: user._id.toString(),
        targetModel: 'User',
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
      });
      // Keep the public response generic even when delivery fails.
    }

    return { message: GENERIC_RESET_MESSAGE };
  }

  async validateToken(token: string, meta?: RequestMeta): Promise<{ valid: true; expiresAt: Date }> {
    const resetToken = await this.findUsableToken(token);
    if (!resetToken) {
      void auditService.log({
        action: AuditAction.PASSWORD_RESET_FAILED,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { operation: 'validate_token' },
      });
      throw new AppError(INVALID_RESET_TOKEN_MESSAGE, HttpStatus.BAD_REQUEST, ErrorCode.TOKEN_INVALID);
    }

    return { valid: true, expiresAt: resetToken.expiresAt };
  }

  async resetPassword(
    token: string,
    newPassword: string,
    meta?: RequestMeta
  ): Promise<{ message: string }> {
    const candidateToken = await this.findUsableToken(token);
    if (!candidateToken) {
      void auditService.log({
        action: AuditAction.PASSWORD_RESET_FAILED,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { operation: 'reset_password' },
      });
      throw new AppError(INVALID_RESET_TOKEN_MESSAGE, HttpStatus.BAD_REQUEST, ErrorCode.TOKEN_INVALID);
    }

    const user = await UserModel.findById(candidateToken.userId).select('+passwordHash');
    if (!user || user.status === AccountStatus.DEACTIVATED) {
      void auditService.log({
        action: AuditAction.PASSWORD_RESET_FAILED,
        ...(user && { targetId: user._id.toString(), targetModel: 'User' }),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { operation: 'reset_password' },
      });
      throw new AppError(INVALID_RESET_TOKEN_MESSAGE, HttpStatus.BAD_REQUEST, ErrorCode.TOKEN_INVALID);
    }

    // Claim the token atomically immediately before changing the password.
    // This prevents two concurrent reset requests from both succeeding.
    const resetToken = await PasswordResetTokenModel.findOneAndUpdate(
      {
        tokenHash: hashResetToken(token),
        usedAt: null,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { usedAt: new Date() } },
      { new: true }
    );
    if (!resetToken) {
      void auditService.log({
        action: AuditAction.PASSWORD_RESET_FAILED,
        targetId: user._id.toString(),
        targetModel: 'User',
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { operation: 'reset_password', reason: 'token_claim_failed' },
      });
      throw new AppError(INVALID_RESET_TOKEN_MESSAGE, HttpStatus.BAD_REQUEST, ErrorCode.TOKEN_INVALID);
    }

    user.passwordHash = await PasswordSecurity.hash(newPassword);
    user.failedLoginAttempts = 0;
    user.lockoutUntil = undefined;
    user.tokenVersion += 1;
    await user.save();

    await RefreshSessionModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'PASSWORD_RESET' } }
    );

    void auditService.log({
      action: AuditAction.PASSWORD_RESET_COMPLETED,
      actorId: user._id.toString(),
      targetId: user._id.toString(),
      targetModel: 'User',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      success: true,
    });

    return { message: 'Password reset successfully. You can now log in.' };
  }

  private async findUsableToken(token: string) {
    const tokenHash = hashResetToken(token);
    const resetToken = await PasswordResetTokenModel.findOne({ tokenHash });
    if (
      !resetToken ||
      resetToken.usedAt ||
      resetToken.revokedAt ||
      resetToken.expiresAt <= new Date()
    ) {
      return null;
    }
    return resetToken;
  }
}

export const passwordResetService = new PasswordResetService();
