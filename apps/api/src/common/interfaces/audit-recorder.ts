export const AUDIT_RECORDER = Symbol('AUDIT_RECORDER');

export interface IAuditRecorder {
  record(entry: {
    actorId: string | null;
    action: string;
    entity: string;
    entityId: string | null;
    before: unknown;
    after: unknown;
    reason: string | null;
  }): Promise<void>;
}
