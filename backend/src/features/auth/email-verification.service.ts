import crypto from 'crypto';
import { env } from '../../config/env.config';
import { logger } from '../../config/logger.config';
import { AppError } from '../../shared/errors/app-error';
import { ErrorCode } from '../../constants/error-codes.constant';
import { HttpStatus } from '../../constants/http-status.constant';
import { UserRole } from '../../constants/roles.constant';
import { AccountStatus, IUser } from '../users/user.types';
import { UserModel } from '../users/user.model';
import { AuditAction } from '../audit/audit-log.model';
import { auditService } from '../audit/audit.service';
import { emailService } from './email.service';
import { EmailVerificationTokenModel } from './email-verification-token.model';
import { RequestMeta } from './auth.types';

const GENERIC_VERIFICATION_MESSAGE =
  'If an account exists for that email and requires verification, a verification email has been sent.';
const INVALID_VERIFICATION_MESSAGE = 'This email-verification link is invalid or has expired.';
const VERIFICATION_CLAIM_TTL_MS = 60 * 1000;

function hashVerificationToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createVerificationToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export class EmailVerificationService {
  private async claimVerificationToken(tokenHash: string, now: Date) {
    const claimId = crypto.randomUUID();
    const claimExpiresAt = new Date(now.getTime() + VERIFICATION_CLAIM_TTL_MS);
    const claimedToken = await EmailVerificationTokenModel.findOneAndUpdate(
      {
        tokenHash,
        usedAt: null,
        revokedAt: null,
        expiresAt: { $gt: now },
        $or: [
          { claimId: { $exists: false } },
          { claimId: null },
          { claimExpiresAt: { $lte: now } },
        ],
      },
      { $set: { claimId, claimExpiresAt } },
      { new: true }
    );

    return claimedToken ? { token: claimedToken, claimId } : null;
  }

  private async releaseVerificationClaim(tokenId: unknown, claimId: string): Promise<void> {
    await EmailVerificationTokenModel.updateOne(
      {
        _id: tokenId,
        claimId,
        usedAt: null,
        revokedAt: null,
      },
      { $unset: { claimId: '', claimExpiresAt: '' } }
    );
  }

  private async issueVerificationEmail(
    user: IUser,
    meta: RequestMeta | undefined,
    action?: AuditAction
  ) {
    const now = new Date();

    await EmailVerificationTokenModel.updateMany(
      { userId: user._id, usedAt: null, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'SUPERSEDED' } }
    );

    const rawToken = createVerificationToken();
    const expiresAt = new Date(now.getTime() + env.EMAIL_VERIFICATION_TOKEN_TTL_MINUTES * 60 * 1000);
    await EmailVerificationTokenModel.create({
      userId: user._id,
      tokenHash: hashVerificationToken(rawToken),
      expiresAt,
      requestedIp: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    if (action) {
      void auditService.log({
        action,
        actorId: user._id.toString(),
        targetId: user._id.toString(),
        targetModel: 'User',
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: true,
      });
    }

    const verificationUrl = `${env.EMAIL_VERIFICATION_URL}?token=${encodeURIComponent(rawToken)}`;
    try {
      await emailService.sendEmailVerificationEmail({
        to: user.email,
        verificationUrl,
        expiresInMinutes: env.EMAIL_VERIFICATION_TOKEN_TTL_MINUTES,
      });
    } catch (error) {
      logger.error('Email verification delivery failed:', error);
      void auditService.log({
        action: AuditAction.EMAIL_VERIFICATION_DELIVERY_FAILED,
        actorId: user._id.toString(),
        targetId: user._id.toString(),
        targetModel: 'User',
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
      });
    }
  }

  async requestVerification(email: string, meta?: RequestMeta): Promise<{ message: string }> {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await UserModel.findOne({ email: normalizedEmail }).select(
      '_id email status isEmailVerified'
    );

    void auditService.log({
      action: AuditAction.EMAIL_VERIFICATION_RESEND_REQUESTED,
      ...(user && { targetId: user._id.toString(), targetModel: 'User' }),
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      success: true,
      metadata: { accountMatched: Boolean(user) },
    });

    // Keep this response identical for unknown, verified, rejected, and
    // deactivated accounts so resend cannot be used for account enumeration.
    if (
      !user ||
      user.isEmailVerified ||
      user.status === AccountStatus.REJECTED ||
      user.status === AccountStatus.DEACTIVATED
    ) {
      return { message: GENERIC_VERIFICATION_MESSAGE };
    }

    try {
      await this.issueVerificationEmail(user, meta);
    } catch (error) {
      logger.error('Email verification request failed:', error);
    }

    return { message: GENERIC_VERIFICATION_MESSAGE };
  }

  async sendInitialVerification(user: IUser, meta?: RequestMeta): Promise<void> {
    try {
      await this.issueVerificationEmail(user, meta, AuditAction.EMAIL_VERIFICATION_REQUESTED);
    } catch (error) {
      // Registration remains successful even when a provider is temporarily
      // unavailable; the user can request another message through resend.
      logger.error('Initial email verification request failed:', error);
    }
  }

  async verifyEmail(token: string, meta?: RequestMeta): Promise<{ message: string }> {
    const tokenHash = hashVerificationToken(token);
    const candidateToken = await EmailVerificationTokenModel.findOne({ tokenHash }).select('+tokenHash');
    if (
      !candidateToken ||
      candidateToken.usedAt ||
      candidateToken.revokedAt ||
      candidateToken.expiresAt <= new Date()
    ) {
      return this.rejectVerification(meta);
    }

    const user = await UserModel.findById(candidateToken.userId);
    if (!user || user.status === AccountStatus.REJECTED || user.status === AccountStatus.DEACTIVATED) {
      return this.rejectVerification(meta, user?._id.toString());
    }

    // Claim the token atomically without consuming it. The claim is released
    // if account state cannot be updated, so a failed activation can recover.
    const claim = await this.claimVerificationToken(tokenHash, new Date());
    if (!claim) {
      return this.rejectVerification(meta, user._id.toString());
    }

    try {
      user.isEmailVerified = true;
      if (user.role === UserRole.CUSTOMER && user.status === AccountStatus.PENDING_EMAIL_VERIFICATION) {
        user.status = AccountStatus.ACTIVE;
      }
      await user.save();

      // Invalidate every other outstanding token before finalizing this one.
      // The current claim is excluded so it can be marked used separately.
      await EmailVerificationTokenModel.updateMany(
        {
          userId: user._id,
          _id: { $ne: claim.token._id },
          usedAt: null,
          revokedAt: null,
        },
        { $set: { revokedAt: new Date(), revokedReason: 'VERIFIED' } }
      );

      const finalizedToken = await EmailVerificationTokenModel.findOneAndUpdate(
        {
          _id: claim.token._id,
          claimId: claim.claimId,
          usedAt: null,
          revokedAt: null,
        },
        { $set: { usedAt: new Date() }, $unset: { claimId: '', claimExpiresAt: '' } },
        { new: true }
      );

      if (!finalizedToken) {
        throw new Error('Email verification claim was lost before finalization.');
      }
    } catch (_error) {
      try {
        await this.releaseVerificationClaim(claim.token._id, claim.claimId);
      } catch (_releaseError) {
        logger.error('Email verification claim recovery failed.');
      }
      logger.error('Email verification state update failed.');
      throw new AppError(
        'Email verification could not be completed. Please try again.',
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR
      );
    }

    void auditService.log({
      action: AuditAction.EMAIL_VERIFIED,
      actorId: user._id.toString(),
      targetId: user._id.toString(),
      targetModel: 'User',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      success: true,
      metadata: { role: user.role, status: user.status },
    });

    return { message: 'Email verified successfully. You can now log in.' };
  }

  private async rejectVerification(meta?: RequestMeta, targetId?: string): Promise<never> {
    void auditService.log({
      action: AuditAction.EMAIL_VERIFICATION_FAILED,
      ...(targetId && { targetId, targetModel: 'User' }),
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      success: false,
      metadata: { reason: 'INVALID_OR_EXPIRED_TOKEN' },
    });
    throw new AppError(INVALID_VERIFICATION_MESSAGE, HttpStatus.BAD_REQUEST, ErrorCode.TOKEN_INVALID);
  }
}

export const emailVerificationService = new EmailVerificationService();
