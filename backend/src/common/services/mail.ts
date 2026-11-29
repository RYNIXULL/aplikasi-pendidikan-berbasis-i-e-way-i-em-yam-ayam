import { logger } from '../../config/logger';

export interface MailProvider {
  sendPasswordResetEmail(params: {
    toEmail: string;
    resetToken: string;
    expiresMinutes: number;
    purpose?: 'RESET' | 'INVITE';
  }): Promise<void>;
  sendSecurityNotificationEmail(params: {
    toEmail: string;
    event: string;
    summary: string;
  }): Promise<void>;
}

class ConsoleDevMailProvider implements MailProvider {
  async sendPasswordResetEmail(params: {
    toEmail: string;
    resetToken: string;
    expiresMinutes: number;
    purpose?: 'RESET' | 'INVITE';
  }): Promise<void> {
    // Development-only structured notice — NEVER logs raw tokens or secrets
    logger.info(
      {
        toEmail: params.toEmail,
        purpose: params.purpose ?? 'RESET',
        expiresMinutes: params.expiresMinutes,
        provider: 'console_dev',
      },
      'Password invite/reset email queued via dev adapter (configure SMTP provider for production)',
    );
  }

  async sendSecurityNotificationEmail(params: {
    toEmail: string;
    event: string;
    summary: string;
  }): Promise<void> {
    logger.info(
      {
        toEmail: params.toEmail,
        event: params.event,
        summary: params.summary,
        provider: 'console_dev',
      },
      'Security notification email queued via dev adapter',
    );
  }
}

export const mailProvider: MailProvider = new ConsoleDevMailProvider();
