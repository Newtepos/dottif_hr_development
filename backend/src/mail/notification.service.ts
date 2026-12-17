import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from './mail.service.js';

export type RequestEvent =
  | 'SUBMITTED' // to the supervisor
  | 'APPROVED' // to the employee
  | 'REJECTED' // to the employee
  | 'CANCELLED_BY_SUPERVISOR' // to the employee
  | 'CANCELLED_BY_EMPLOYEE'; // to the supervisor

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const fmtDay = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const PORTION: Record<string, string> = { MORNING: ' (morning)', AFTERNOON: ' (afternoon)', FULL_DAY: '', HOURS: '' };

const STATUS_TEXT: Record<RequestEvent, string> = {
  SUBMITTED: 'Waiting for your review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED_BY_SUPERVISOR: 'Cancelled by your supervisor',
  CANCELLED_BY_EMPLOYEE: 'Cancelled by the employee',
};

type Person = { firstName: string; lastName: string; email: string; isActive: boolean };

/** Builds and sends the workflow emails of proposal section 13. */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Never throws: a failed notification must not undo or fail the action itself. */
  async leave(event: RequestEvent, requestId: number) {
    try {
      const r = await this.prisma.leaveRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: { user: { include: { supervisor: true } }, leaveType: true },
      });
      const single = r.startDate.getTime() === r.endDate.getTime();
      const dates = single
        ? `${fmtDay(r.startDate)}${PORTION[r.startPortion]}`
        : `${fmtDay(r.startDate)}${PORTION[r.startPortion]} to ${fmtDay(r.endDate)}${PORTION[r.endPortion]}`;
      const days = Number(r.totalDays);
      const hours = r.hours === null ? null : Number(r.hours);
      const amount = hours !== null ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : `${days} ${days === 1 ? 'day' : 'days'}`;
      this.dispatch(event, r.user, r.user.supervisor, {
        kind: r.leaveType.name,
        rows: [
          ['Request type', r.leaveType.name],
          ['Dates', `${dates} · ${amount}`],
          ...(r.reason ? [['Employee reason', r.reason] as [string, string]] : []),
        ],
        reason: event === 'REJECTED' ? r.reviewNote : event.startsWith('CANCELLED') ? r.cancelReason : null,
        reviewPath: `/leave-approval?leave=${r.id}`,
        ownPath: '/my-requests',
      });
    } catch (err) {
      this.logger.error(`Leave notification ${event} #${requestId} failed: ${err}`);
    }
  }

  async shiftChange(event: RequestEvent, requestId: number) {
    try {
      const r = await this.prisma.shiftChangeRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: { user: { include: { supervisor: true } }, credit: true },
      });
      const hours = Number(r.hours);
      const rows: [string, string][] = [
        ['Request type', 'Shift Change Credit'],
        ['Work date', `${fmtDay(r.workDate)} · ${hours} ${hours === 1 ? 'hour' : 'hours'}`],
      ];
      if (r.details) rows.push(['Details', r.details]);
      if (event === 'APPROVED' && r.credit) {
        rows.push(['Shift Change Credit valid until', fmtDay(new Date(r.credit.expiresAt.getTime() - 1))]);
      }
      this.dispatch(event, r.user, r.user.supervisor, {
        kind: 'Shift Change claim',
        rows,
        reason: event === 'REJECTED' ? r.reviewNote : event.startsWith('CANCELLED') ? r.cancelReason : null,
        reviewPath: `/leave-approval?shift=${r.id}`,
        ownPath: '/my-requests?tab=shift',
      });
    } catch (err) {
      this.logger.error(`Shift Change notification ${event} #${requestId} failed: ${err}`);
    }
  }

  private dispatch(
    event: RequestEvent,
    employee: Person,
    supervisor: Person | null,
    c: { kind: string; rows: [string, string][]; reason: string | null; reviewPath: string; ownPath: string },
  ) {
    const toSupervisor = event === 'SUBMITTED' || event === 'CANCELLED_BY_EMPLOYEE';
    const recipient = toSupervisor ? supervisor : employee;
    if (!recipient?.isActive) return; // no supervisor assigned, or a deactivated account

    const name = `${employee.firstName} ${employee.lastName}`;
    const subject = {
      SUBMITTED: `New ${c.kind} from ${name}`,
      APPROVED: `Your ${c.kind} was approved`,
      REJECTED: `Your ${c.kind} was rejected`,
      CANCELLED_BY_SUPERVISOR: `Your approved ${c.kind} was cancelled`,
      CANCELLED_BY_EMPLOYEE: `${name} cancelled their ${c.kind}`,
    }[event];
    const reasonLabel = event === 'REJECTED' ? 'Rejection reason' : 'Cancellation reason';
    const rows: [string, string][] = [
      ['Employee', name],
      ...c.rows,
      ['Status', STATUS_TEXT[event]],
      ...(c.reason ? [[reasonLabel, c.reason] as [string, string]] : []),
    ];
    const url = `${this.config.get('APP_URL', { infer: true }).replace(/\/$/, '')}${event === 'SUBMITTED' ? c.reviewPath : c.ownPath}`;
    const button = event === 'SUBMITTED' ? 'Review request' : 'View request';

    const html = `<!doctype html><html><body style="margin:0;background:#F6F1E8;font-family:Arial,Helvetica,sans-serif;color:#2F2F2F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td style="font-size:13px;letter-spacing:3px;color:#59554D">DOTTIF</td></tr>
<tr><td style="padding:12px 0 18px;font-size:20px;font-weight:bold;color:#174C3D">${esc(subject)}</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">
${rows.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#919191;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`).join('\n')}
</table></td></tr>
<tr><td style="padding-top:24px"><a href="${esc(url)}" style="display:inline-block;background:#174C3D;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:8px;font-size:14px">${button}</a></td></tr>
</table>
<div style="font-size:12px;color:#919191;padding-top:12px">Dottif Leave Management · automatic message</div>
</td></tr></table></body></html>`;
    const text = `${subject}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${button}: ${url}\n`;
    this.mail.send({ to: recipient.email, subject, html, text });
  }
}
