import { z } from 'zod';
import { env } from '../config/env.config';
import { connectDatabase, disconnectDatabase } from '../database/connection';
import { UserModel } from '../features/users/user.model';
import { AccountStatus } from '../features/users/user.types';
import { roleService } from '../features/roles/role.service';
import { auditService } from '../features/audit/audit.service';
import { AuditAction } from '../features/audit/audit-log.model';
import { PasswordSecurity } from '../security/password.security';
import { UserRole } from '../constants/roles.constant';
import { strongPasswordSchema, phoneNumberSchema } from '../features/auth/auth.validation';
import { logger } from '../config/logger.config';

const adminSeedEnvSchema = z.object({
  INITIAL_ADMIN_EMAIL: z.string().trim().toLowerCase().email('INITIAL_ADMIN_EMAIL must be a valid email.'),
  INITIAL_ADMIN_PASSWORD: strongPasswordSchema,
  INITIAL_ADMIN_FULL_NAME: z.string().trim().min(2, 'INITIAL_ADMIN_FULL_NAME must be at least 2 characters.'),
  INITIAL_ADMIN_PHONE: phoneNumberSchema,
});

export interface SeedAdminResult {
  created: boolean;
  adminId?: string;
  email?: string;
  reason?: string;
}

/**
 * Provisions the initial system administrator once using environment variables.
 * Refuses to run if any Admin account already exists, preventing accidental duplicates.
 */
export async function seedInitialAdmin(sourceEnv: NodeJS.ProcessEnv = process.env): Promise<SeedAdminResult> {
  const parsed = adminSeedEnvSchema.safeParse(sourceEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid initial admin environment variables:\n  - ${issues.join('\n  - ')}`);
  }

  await roleService.seedDefaultRoles();

  const existingAdmin = await UserModel.findOne({ role: UserRole.ADMIN }).select('_id email');
  if (existingAdmin) {
    return {
      created: false,
      adminId: existingAdmin._id.toString(),
      email: existingAdmin.email,
      reason: 'An initial administrator account already exists.',
    };
  }

  const { INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_PASSWORD, INITIAL_ADMIN_FULL_NAME, INITIAL_ADMIN_PHONE } =
    parsed.data;

  const conflict = await UserModel.findOne({
    $or: [{ email: INITIAL_ADMIN_EMAIL }, { phoneNumber: INITIAL_ADMIN_PHONE }],
  }).select('_id');

  if (conflict) {
    throw new Error('A non-admin user already exists with INITIAL_ADMIN_EMAIL or INITIAL_ADMIN_PHONE.');
  }

  const passwordHash = await PasswordSecurity.hash(INITIAL_ADMIN_PASSWORD);

  const admin = await UserModel.create({
    email: INITIAL_ADMIN_EMAIL,
    passwordHash,
    role: UserRole.ADMIN,
    status: AccountStatus.ACTIVE,
    fullName: INITIAL_ADMIN_FULL_NAME,
    phoneNumber: INITIAL_ADMIN_PHONE,
    isEmailVerified: true,
    isPhoneVerified: true,
    tokenVersion: 0,
    failedLoginAttempts: 0,
  });

  await auditService.log({
    action: AuditAction.USER_REGISTERED,
    actorId: admin._id.toString(),
    targetId: admin._id.toString(),
    targetModel: 'User',
    metadata: { role: UserRole.ADMIN, source: 'CLI_BOOTSTRAP' },
  });

  return {
    created: true,
    adminId: admin._id.toString(),
    email: admin.email,
  };
}

async function runCli(): Promise<void> {
  try {
    await connectDatabase(env.MONGO_URI);
    const result = await seedInitialAdmin();
    if (!result.created) {
      logger.warn(`Initial admin bootstrap skipped: ${result.reason}`);
      process.exitCode = 1;
    } else {
      logger.info(`Initial administrator provisioned successfully (${result.email}).`);
    }
  } catch (err) {
    logger.error('Initial admin setup failed:', err instanceof Error ? err.message : 'Unknown error');
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

if (require.main === module) {
  void runCli();
}
