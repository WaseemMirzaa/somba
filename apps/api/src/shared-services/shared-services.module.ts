import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { FxService } from './fx.service';
import { I18nService } from './i18n.service';
import { AUDIT_RECORDER } from '../common/interfaces/audit-recorder';

/**
 * @Global() module that provides AuditService, FxService, and I18nService.
 * Imported in app.module.ts AFTER CommonModule so that the AUDIT_RECORDER
 * binding here (useExisting: AuditService) overrides CommonModule's no-op
 * fallback — Nest's last-write-wins provider resolution.
 */
@Global()
@Module({
  providers: [
    AuditService,
    // Override the CommonModule no-op AUDIT_RECORDER with the real AuditService
    { provide: AUDIT_RECORDER, useExisting: AuditService },
    FxService,
    I18nService,
  ],
  exports: [
    AuditService,
    AUDIT_RECORDER,
    FxService,
    I18nService,
  ],
})
export class SharedServicesModule {}
