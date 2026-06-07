import type { IBaseRepository } from './base.repository.interface';

export interface AuditLog {
  id: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  before: unknown | null;
  after: unknown | null;
  reason: string | null;
  createdAt: string;
}

export interface IAuditRepository extends IBaseRepository<AuditLog> {}
