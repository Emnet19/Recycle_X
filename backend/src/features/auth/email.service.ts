import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env.config';
import { logger } from '../../config/logger.config';

export interface PasswordResetEmail {
  to: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface EmailVerificationEmail {
  to: string;
  verificationUrl: string;
  expiresInMinutes: number;
}

class EmailService {
  private transporter?: Transporter;

  private getTransporter(): Transporter {
    if (env.EMAIL_PROVIDER !== 'smtp' || !env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD) {
      throw new Error('SMTP email provider is not fully configured.');
    }

    this.transporter ??= nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
    });
    return this.transporter;
  }

  async sendPasswordResetEmail(message: PasswordResetEmail): Promise<void> {
    if (env.EMAIL_PROVIDER === 'console') {
      if (env.NODE_ENV === 'production') {
        throw new Error('Console email delivery is disabled in production.');
      }

      // This is deliberately available only outside production to make local
      // password-reset testing possible without claiming an email was sent.
      logger.warn('📧 DEV EMAIL | Password reset email was not sent to a provider.');
      logger.info(`📧 DEV RESET LINK | Expires in ${message.expiresInMinutes} minutes | ${message.resetUrl}`);
      return;
    }

    await this.getTransporter().sendMail({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: 'Reset your RecycleX password',
      text: [
        'We received a request to reset your RecycleX password.',
        `Use this link within ${message.expiresInMinutes} minutes:`,
        message.resetUrl,
        'If you did not request this, you can safely ignore this email.',
      ].join('\n\n'),
      html: `
        <p>We received a request to reset your RecycleX password.</p>
        <p><a href="${message.resetUrl}">Reset your password</a></p>
        <p>This link expires in ${message.expiresInMinutes} minutes.</p>
        <p>If you did not request this, you can safely ignore this email.</p>
      `,
    });

    logger.info('📧 PASSWORD RESET EMAIL SENT | SMTP delivery completed.');
  }

  async sendEmailVerificationEmail(message: EmailVerificationEmail): Promise<void> {
    if (env.EMAIL_PROVIDER === 'console') {
      if (env.NODE_ENV === 'production') {
        throw new Error('Console email delivery is disabled in production.');
      }

      // Never print the verification URL or token. A real provider must be
      // configured when an operator needs to complete verification locally.
      logger.warn('DEV EMAIL | Verification email was not sent to a provider.');
      return;
    }

    await this.getTransporter().sendMail({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: 'Verify your RecycleX email address',
      text: [
        'Welcome to RecycleX.',
        `Use this link within ${message.expiresInMinutes} minutes to verify your email address:`,
        message.verificationUrl,
        'If you did not create this account, you can safely ignore this email.',
      ].join('\n\n'),
      html: `
        <p>Welcome to RecycleX.</p>
        <p><a href="${message.verificationUrl}">Verify your email address</a></p>
        <p>This link expires in ${message.expiresInMinutes} minutes.</p>
        <p>If you did not create this account, you can safely ignore this email.</p>
      `,
    });

    logger.info('EMAIL VERIFICATION EMAIL SENT | SMTP delivery completed.');
  }
}

export const emailService = new EmailService();
