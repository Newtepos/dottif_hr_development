import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../config/env.js';

export type Mail = { to: string; subject: string; html: string; text: string };

/**
 * Sends email. MAIL_DRIVER=smtp talks to Mailpit locally (http://localhost:8025);
 * MAIL_DRIVER=resend uses the Resend HTTP API in production. In tests nothing is sent:
 * messages are collected in `outbox` instead.
 *
 * Sending never blocks or fails the request that triggered it: errors are logged.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter?: Transporter;
  readonly outbox: Mail[] = [];

  constructor(private readonly config: ConfigService<Env, true>) {}

  send(mail: Mail): void {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') {
      this.outbox.push(mail);
      return;
    }
    this.deliver(mail).catch((err: unknown) =>
      this.logger.error(`Email "${mail.subject}" to ${mail.to} failed: ${err instanceof Error ? err.message : err}`),
    );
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
    this.transporter ??= nodemailer.createTransport({
      host: this.config.get('SMTP_HOST', { infer: true }),
      port: this.config.get('SMTP_PORT', { infer: true }),
      secure: false,
      connectionTimeout: 10_000,
    });
    await this.transporter.sendMail({ from, ...mail });
  }
}
