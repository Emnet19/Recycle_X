import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.config';
import { AuthenticatedUser } from '../shared/types/express';

export interface JwtTokenPair {
  accessToken: string;
  refreshToken: string;
  refreshJti: string;
  refreshExpiresAt: Date;
}

export interface RefreshTokenPayload extends AuthenticatedUser {
  jti: string;
  familyId: string;
}

function parseDurationMs(duration: string): number {
  const match = /^(\d+)(ms|s|m|h|d)$/i.exec(duration.trim());
  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * (multipliers[unit] ?? 1000);
}

export class JwtSecurity {
  static generateTokenPair(user: AuthenticatedUser, familyId?: string): JwtTokenPair {
    const refreshJti = crypto.randomUUID();
    const resolvedFamilyId = familyId ?? crypto.randomUUID();

    const accessToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 0,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
    );

    const refreshToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 0,
        jti: refreshJti,
        familyId: resolvedFamilyId,
      },
      env.JWT_REFRESH_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
    );

    const refreshExpiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

    return { accessToken, refreshToken, refreshJti, refreshExpiresAt };
  }

  static verifyAccessToken(token: string): AuthenticatedUser {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthenticatedUser;
  }

  static verifyRefreshToken(token: string): RefreshTokenPayload {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  }

  static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
