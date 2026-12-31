import { UserRole } from '../../constants/roles.constant';
import { AccountStatus } from '../users/user.types';

export interface RegisterDto {
  email: string;
  password: string;
  role: UserRole;
  fullName: string;
  phoneNumber: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface SanitizedAuthUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  phoneNumber: string;
  status: AccountStatus;
  isEmailVerified: boolean;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
}

export interface RegisterResult {
  user: SanitizedAuthUser;
  requiresApproval: boolean;
  requiresEmailVerification: boolean;
  tokens?: AuthTokens;
}

export interface AuthResult {
  user: SanitizedAuthUser;
  tokens: AuthTokens;
}
