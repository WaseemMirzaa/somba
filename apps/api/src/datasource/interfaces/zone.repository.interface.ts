import type { IBaseRepository } from './base.repository.interface';

export interface Zone {
  id: string;
  city: string;
  name: string;
  bounds: unknown | null;
  createdAt: string;
}

export interface IZoneRepository extends IBaseRepository<Zone> {
  findByCity(city: string): Promise<Zone[]>;
}
