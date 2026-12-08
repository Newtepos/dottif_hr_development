import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service.js';
import { NotificationService } from './notification.service.js';

@Global()
@Module({
  providers: [MailService, NotificationService],
  exports: [MailService, NotificationService],
})
export class MailModule {}
