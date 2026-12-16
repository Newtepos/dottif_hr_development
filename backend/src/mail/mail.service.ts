import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../config/env.js';

export type Mail = { to: string; subject: string; html: string; text: string };

/**
 * Sends email. MAIL_DRIVER=smtp talks to Mailpit locally (http://localhost:8025) or to a real
 * SMTP server such as Gmail (SMTP_USER, SMTP_PASS, SMTP_SECURE); MAIL_DRIVER=resend uses the
 * Resend HTTP API. In tests nothing is sent: messages are collected in `outbox` instead.
 *
 * Email is optional. With MAIL_DRIVER=none, or in production with smtp but no SMTP login,
 * emails are skipped and logged so the app can go live before email is set up.
 *
 * Sending never blocks or fails the request that triggered it: errors are logged.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter?: Transporter;
  readonly outbox: Mail[] = [];
  /** Why email is off, or undefined when it is on. */
  private readonly disabledReason?: string;

  constructor(private readonly config: ConfigService<Env, true>) {
    this.disabledReason = this.findDisabledReason();
    if (this.disabledReason) {
      this.logger.warn(`Email is off (${this.disabledReason}). Notifications are logged, not sent.`);
    }
  }

  send(mail: Mail): void {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') {
      this.outbox.push(mail);
      return;
    }
    if (this.disabledReason) {
      this.logger.log(`Email off, skipped "${mail.subject}" to ${mail.to}`);
      return;
    }
    this.deliver(mail).catch((err: unknown) =>
      this.logger.error(`Email "${mail.subject}" to ${mail.to} failed: ${err instanceof Error ? err.message : err}`),
    );
  }

  private findDisabledReason(): string | undefined {
    const driver = this.config.get('MAIL_DRIVER', { infer: true });
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return undefined;
    if (driver === 'none') return 'MAIL_DRIVER=none';
    if (driver === 'resend' && !this.config.get('RESEND_API_KEY', { infer: true })) {
      return 'RESEND_API_KEY is not set';
    }
    if (
      driver === 'smtp' &&
      this.config.get('NODE_ENV', { infer: true }) === 'production' &&
      !(this.config.get('SMTP_USER', { infer: true }) && this.config.get('SMTP_PASS', { infer: true }))
    ) {
      return 'SMTP_USER and SMTP_PASS are not set';
    }
    return undefined;
  }

  private async deliver(mail: Mail) {
    const from = this.config.get('MAIL_FROM', { infer: true });
    if (this.config.get('MAIL_DRIVER', { infer: true }) === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.get('RESEND_API_KEY', { infer: true })}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return;
    }
    if (!this.transporter) {
      const user = this.config.get('SMTP_USER', { infer: true });
      const pass = this.config.get('SMTP_PASS', { infer: true });
      this.transporter = nodemailer.createTransport({
        host: this.config.get('SMTP_HOST', { infer: true }),
        port: this.config.get('SMTP_PORT', { infer: true }),
        secure: this.config.get('SMTP_SECURE', { infer: true }),
        auth: user && pass ? { user, pass } : undefined,
        connectionTimeout: 10_000,
      });
    }
    await this.transporter.sendMail({ from, ...mail });
  }
}
