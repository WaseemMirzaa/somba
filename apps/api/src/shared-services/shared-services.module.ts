import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { FxService } from './fx.service';
import { I18nService } from './i18n.service';
import { AUDIT_RECORDER } from '../common/interfaces/audit-recorder';

/**
 * @Global() module providing the real AuditService, FxService, I18nService.
 * It is the SINGLE owner of the AUDIT_RECORDER binding (useExisting:
 * AuditService). CommonModule imports this module so AuditInterceptor
 * resolves the real recorder. Acyclic: AuditService injects only REPO.AUDIT
 * (global DataSourceModule), nothing from CommonModule.
 */
@Global()
@Module({
  providers: [
    AuditService,
    // Single owner of AUDIT_RECORDER — binds the real AuditService to the token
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
