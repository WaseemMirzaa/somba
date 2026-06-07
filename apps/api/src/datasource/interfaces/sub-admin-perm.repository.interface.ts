import type { Capability } from '@somba/contracts';
import type { IBaseRepository } from './base.repository.interface';

export interface SubAdminPerm {
  id: string;
  userId: string;
  capability: Capability;
  createdAt: string;
}

export interface ISubAdminPermRepository extends IBaseRepository<SubAdminPerm> {
  /** Returns the list of capability strings granted to this user. */
  findCapabilities(userId: string): Promise<string[]>;
}
