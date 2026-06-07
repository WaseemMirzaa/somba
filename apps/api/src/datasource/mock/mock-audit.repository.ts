import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  AuditLog,
  IAuditRepository,
} from '../interfaces/audit.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockAuditRepository
  extends MockBaseRepository<AuditLog>
  implements IAuditRepository
{
  constructor(store: MockStore) {
    super(store, 'audit_logs', ID_PREFIX.audit);
  }
}
