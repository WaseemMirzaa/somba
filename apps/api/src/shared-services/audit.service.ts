import { Inject, Injectable } from '@nestjs/common';
import { REPO } from '../config/constants';
import type { IAuditRepository } from '../datasource/interfaces/audit.repository.interface';
import type { IAuditRecorder } from '../common/interfaces/audit-recorder';
import { ID_PREFIX } from '@somba/contracts';
import { newId } from '../utils/ids';

/**
 * Implements IAuditRecorder — writes an audit_logs row via the audit repository.
 * Bound to the AUDIT_RECORDER token in SharedServicesModule (overriding the
 * CommonModule no-op fallback) so that AuditInterceptor uses the real service.
 */
@Injectable()
export class AuditService implements IAuditRecorder {
  constructor(
    @Inject(REPO.AUDIT) private readonly auditRepo: IAuditRepository,
  ) {}

  async record(entry: {
    actorId: string | null;
    action: string;
    entity: string;
    entityId: string | null;
    before: unknown;
    after: unknown;
    reason: string | null;
  }): Promise<void> {
    await this.auditRepo.create({
      id: newId(ID_PREFIX.audit),
      actorId: entry.actorId,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      before: entry.before,
      after: entry.after,
      reason: entry.reason,
    });
  }
}
