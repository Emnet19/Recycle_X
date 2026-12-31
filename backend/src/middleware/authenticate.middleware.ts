import { Request, Response, NextFunction } from 'express';
import { JwtSecurity } from '../security/jwt.security';
import { UserModel } from '../features/users/user.model';
import { AccountStatus } from '../features/users/user.types';
import { AppError } from '../shared/errors/app-error';
import { HttpStatus } from '../constants/http-status.constant';
import { ErrorCode } from '../constants/error-codes.constant';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(
        'Authentication token required. Format: Bearer <token>',
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED
      );
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw new AppError('Authentication token required.', HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED);
    }

    let payload: ReturnType<typeof JwtSecurity.verifyAccessToken>;
    try {
      payload = JwtSecurity.verifyAccessToken(token);
    } catch (err: unknown) {
      const isExpired = err instanceof Error && err.name === 'TokenExpiredError';
      throw new AppError(
        isExpired ? 'Access token has expired.' : 'Invalid access token.',
        HttpStatus.UNAUTHORIZED,
        isExpired ? ErrorCode.TOKEN_EXPIRED : ErrorCode.TOKEN_INVALID
      );
    }

    // Verify user existence, tokenVersion, and account status from MongoDB (zero-trust claims)
    const user = await UserModel.findById(payload.id).select(
      'email role status tokenVersion isEmailVerified'
    );
    if (!user) {
      throw new AppError('Authenticated user no longer exists.', HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED);
    }

    if (user.tokenVersion !== (payload.tokenVersion ?? 0)) {
      throw new AppError(
        'Session has been invalidated. Please log in again.',
        HttpStatus.UNAUTHORIZED,
        ErrorCode.TOKEN_INVALID
      );
    }

    if (!user.isEmailVerified) {
      throw new AppError(
        'Email verification is required before accessing this account.',
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_INACTIVE
      );
    }

    if (user.status !== AccountStatus.ACTIVE) {
      throw new AppError(
        `Access denied. Account status is '${user.status}'.`,
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_INACTIVE
      );
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion,
    };
    req.token = token;
    next();
  } catch (error) {
    next(error);
  }
}
