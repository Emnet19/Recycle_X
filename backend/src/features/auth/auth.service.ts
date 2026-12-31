import mongoose from 'mongoose';
import { UserModel } from '../users/user.model';
import { AccountStatus, IUser } from '../users/user.types';
import { RefreshSessionModel } from './refresh-session.model';
import { PasswordSecurity } from '../../security/password.security';
import { JwtSecurity } from '../../security/jwt.security';
import { auditService } from '../audit/audit.service';
import { AuditAction } from '../audit/audit-log.model';
import { UserRole } from '../../constants/roles.constant';
import { AppError } from '../../shared/errors/app-error';
import { HttpStatus } from '../../constants/http-status.constant';
import { ErrorCode } from '../../constants/error-codes.constant';
import {
  RegisterDto,
  LoginDto,
  AuthResult,
  RegisterResult,
  RequestMeta,
  SanitizedAuthUser,
  AuthTokens,
} from './auth.types';
import { logger } from '../../config/logger.config';
import { emailVerificationService } from './email-verification.service';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

function toSanitizedUser(user: IUser): SanitizedAuthUser {
  return {
    id: (user._id as mongoose.Types.ObjectId).toString(),
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    ...(user.zoneOrSubcity && { zoneOrSubcity: user.zoneOrSubcity }),
    ...(user.companyName && { companyName: user.companyName }),
    ...(user.registrationNumber && { registrationNumber: user.registrationNumber }),
  };
}

export class AuthService {
  private async issueAndStoreTokens(
    user: IUser,
    meta?: RequestMeta,
    familyId?: string
  ): Promise<AuthTokens> {
    const userId = (user._id as mongoose.Types.ObjectId).toString();
    const pair = JwtSecurity.generateTokenPair(
      {
        id: userId,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
      familyId
    );

    const decoded = JwtSecurity.verifyRefreshToken(pair.refreshToken);

    await RefreshSessionModel.create({
      userId: user._id,
      jti: pair.refreshJti,
      tokenHash: JwtSecurity.hashToken(pair.refreshToken),
      familyId: decoded.familyId,
      expiresAt: pair.refreshExpiresAt,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
    };
  }

  async register(dto: RegisterDto, meta?: RequestMeta): Promise<RegisterResult> {
    // Defense in depth: never permit public Admin registration
    if (dto.role === UserRole.ADMIN) {
      throw new AppError(
        'Public registration is not permitted for the administrator role.',
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    const normalizedEmail = dto.email.toLowerCase().trim();
    const normalizedPhone = dto.phoneNumber.replace(/[\s()-]/g, '').trim();

    // Detect duplicate email or phone number
    const existing = await UserModel.findOne({
      $or: [{ email: normalizedEmail }, { phoneNumber: normalizedPhone }],
    }).select('_id');

    if (existing) {
      throw new AppError(
        'An account with this email or phone number already exists.',
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT
      );
    }

    // Customers must verify their email before activation. Collector and
    // company accounts retain the separate administrator approval workflow.
    const status =
      dto.role === UserRole.CUSTOMER
        ? AccountStatus.PENDING_EMAIL_VERIFICATION
        : AccountStatus.PENDING_APPROVAL;

    const passwordHash = await PasswordSecurity.hash(dto.password);

    const newUser = await UserModel.create({
      email: normalizedEmail,
      passwordHash,
      role: dto.role,
      status,
      fullName: dto.fullName.trim(),
      phoneNumber: normalizedPhone,
      zoneOrSubcity: dto.zoneOrSubcity?.trim(),
      companyName: dto.companyName?.trim(),
      registrationNumber: dto.registrationNumber?.trim(),
      isEmailVerified: false,
      isPhoneVerified: false,
      tokenVersion: 0,
      failedLoginAttempts: 0,
    });

    const userId = (newUser._id as mongoose.Types.ObjectId).toString();
    const requiresApproval = status === AccountStatus.PENDING_APPROVAL;
    await emailVerificationService.sendInitialVerification(newUser, meta);

    void auditService.log({
      action: AuditAction.USER_REGISTERED,
      actorId: userId,
      targetId: userId,
      targetModel: 'User',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      metadata: { role: newUser.role, status: newUser.status },
    });

    logger.info(`New user registered with role=${newUser.role}, status=${newUser.status}`);

    return {
      user: toSanitizedUser(newUser),
      requiresApproval,
      requiresEmailVerification: true,
    };
  }

  async login(dto: LoginDto, meta?: RequestMeta): Promise<AuthResult> {
    const email = dto.email.toLowerCase().trim();

    // Find user with passwordHash selected
    const user = await UserModel.findOne({ email }).select('+passwordHash');
    if (!user) {
      // Generic message: do not reveal whether the account exists
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { reason: 'INVALID_CREDENTIALS' },
      });
      throw new AppError(GENERIC_LOGIN_ERROR, HttpStatus.UNAUTHORIZED, ErrorCode.INVALID_CREDENTIALS);
    }

    // Check temporary lockout before verifying password
    if (user.lockoutUntil && user.lockoutUntil > new Date()) {
      const remainingMin = Math.ceil((user.lockoutUntil.getTime() - Date.now()) / 60000);
      void auditService.log({
        action: AuditAction.ACCOUNT_LOCKED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        metadata: { remainingMinutes: remainingMin },
      });
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { reason: 'ACCOUNT_LOCKED' },
      });
      throw new AppError(
        `Account temporarily locked due to repeated failed attempts. Try again in ${remainingMin} minute(s).`,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.ACCOUNT_LOCKED
      );
    }

    // Verify password FIRST so non-active account statuses are not leaked to wrong-password probes
    const passwordValid = await PasswordSecurity.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      user.failedLoginAttempts += 1;

      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockoutUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
        void auditService.log({
          action: AuditAction.ACCOUNT_LOCKED,
          actorId: user._id.toString(),
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
          metadata: { failedAttempts: user.failedLoginAttempts },
        });
      }

      await user.save();
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { attempts: user.failedLoginAttempts, reason: 'INVALID_CREDENTIALS' },
      });

      throw new AppError(GENERIC_LOGIN_ERROR, HttpStatus.UNAUTHORIZED, ErrorCode.INVALID_CREDENTIALS);
    }

    // Enforce account status checks after password verification
    if (!user.isEmailVerified) {
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { reason: 'EMAIL_NOT_VERIFIED' },
      });
      throw new AppError(
        'Please verify your email address before logging in.',
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_INACTIVE
      );
    }

    if (user.status === AccountStatus.PENDING_APPROVAL) {
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { reason: 'PENDING_APPROVAL' },
      });
      throw new AppError(
        'Your account is pending administrator approval.',
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_INACTIVE
      );
    }

    if (user.status === AccountStatus.REJECTED) {
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { reason: 'REJECTED' },
      });
      throw new AppError(
        'Your account application was rejected.',
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_INACTIVE
      );
    }

    if (user.status === AccountStatus.SUSPENDED) {
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { reason: 'SUSPENDED' },
      });
      throw new AppError(
        'Your account is suspended. Contact an administrator.',
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_INACTIVE
      );
    }

    if (user.status === AccountStatus.DEACTIVATED) {
      void auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actorId: user._id.toString(),
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        success: false,
        metadata: { reason: 'DEACTIVATED' },
      });
      throw new AppError(
        'Your account has been deactivated.',
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_INACTIVE
      );
    }

    // Reset failure counters on successful login
    if (user.failedLoginAttempts > 0 || user.lockoutUntil) {
      user.failedLoginAttempts = 0;
      user.lockoutUntil = undefined;
      await user.save();
    }

    const tokens = await this.issueAndStoreTokens(user, meta);

    void auditService.log({
      action: AuditAction.USER_LOGGED_IN,
      actorId: user._id.toString(),
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      metadata: { role: user.role },
    });

    return {
      user: toSanitizedUser(user),
      tokens,
    };
  }

  async refreshToken(token: string, meta?: RequestMeta): Promise<AuthTokens> {
    let payload: ReturnType<typeof JwtSecurity.verifyRefreshToken>;

    try {
      payload = JwtSecurity.verifyRefreshToken(token);
    } catch {
      void auditService.log({
        action: AuditAction.REFRESH_TOKEN_REVOKED,
        success: false,
        metadata: { reason: 'INVALID_OR_EXPIRED_TOKEN' },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new AppError('Invalid or expired refresh token.', HttpStatus.UNAUTHORIZED, ErrorCode.TOKEN_INVALID);
    }

    const incomingHash = JwtSecurity.hashToken(token);
    const session = await RefreshSessionModel.findOne({ tokenHash: incomingHash });

    if (!session) {
      void auditService.log({
        action: AuditAction.REFRESH_TOKEN_REVOKED,
        success: false,
        metadata: { reason: 'SESSION_NOT_FOUND' },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new AppError('Refresh session not found or expired.', HttpStatus.UNAUTHORIZED, ErrorCode.TOKEN_INVALID);
    }

    // Reuse detection: if a rotated/revoked refresh token is presented again, revoke the whole family
    if (session.revokedAt) {
      await RefreshSessionModel.updateMany(
        { familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'TOKEN_REUSE_DETECTED' } }
      );
      await UserModel.findByIdAndUpdate(session.userId, { $inc: { tokenVersion: 1 } });
      void auditService.log({
        action: AuditAction.REFRESH_TOKEN_REUSE_DETECTED,
        actorId: session.userId.toString(),
        targetId: session.userId.toString(),
        targetModel: 'User',
        success: false,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new AppError(
        'Refresh token has already been used or revoked. Please log in again.',
        HttpStatus.UNAUTHORIZED,
        ErrorCode.TOKEN_INVALID
      );
    }

    if (session.expiresAt <= new Date()) {
      session.revokedAt = new Date();
      session.revokedReason = 'EXPIRED';
      await session.save();
      void auditService.log({
        action: AuditAction.REFRESH_TOKEN_REVOKED,
        actorId: session.userId.toString(),
        targetId: session.userId.toString(),
        targetModel: 'User',
        success: false,
        metadata: { reason: 'EXPIRED' },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      throw new AppError('Refresh token has expired.', HttpStatus.UNAUTHORIZED, ErrorCode.TOKEN_EXPIRED);
    }

    const user = await UserModel.findById(session.userId);
    if (!user) {
      throw new AppError('User no longer exists.', HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED);
    }

    if (user.tokenVersion !== payload.tokenVersion) {
      throw new AppError(
        'Refresh session has been invalidated. Please log in again.',
        HttpStatus.UNAUTHORIZED,
        ErrorCode.TOKEN_INVALID
      );
    }

    if (user.status !== AccountStatus.ACTIVE) {
      throw new AppError('Account is not active.', HttpStatus.FORBIDDEN, ErrorCode.ACCOUNT_INACTIVE);
    }

    // Issue rotated token pair under the same familyId
    const nextTokens = await this.issueAndStoreTokens(user, meta, session.familyId);
    session.revokedAt = new Date();
    session.revokedReason = 'ROTATED';
    session.replacedByTokenHash = JwtSecurity.hashToken(nextTokens.refreshToken);
    await session.save();

    void auditService.log({
      action: AuditAction.REFRESH_TOKEN_ROTATED,
      actorId: user._id.toString(),
      targetId: user._id.toString(),
      targetModel: 'User',
      success: true,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return nextTokens;
  }

  async logout(userId: string, refreshToken?: string, meta?: RequestMeta): Promise<void> {
    if (refreshToken) {
      const tokenHash = JwtSecurity.hashToken(refreshToken);
      await RefreshSessionModel.updateOne(
        { userId, tokenHash, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT' } }
      );
    } else {
      await RefreshSessionModel.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT_ALL' } }
      );
    }

    // Increment tokenVersion so existing access tokens fail DB-backed checks immediately
    await UserModel.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });

    void auditService.log({
      action: AuditAction.USER_LOGGED_OUT,
      actorId: userId,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      success: true,
    });
  }

  async getMe(userId: string): Promise<SanitizedAuthUser> {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return toSanitizedUser(user);
  }
}

export const authService = new AuthService();
