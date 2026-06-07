import type { IBaseRepository } from './base.repository.interface';

export interface Warehouse {
  id: string;
  name: string;
  city: string;
  createdAt: string;
}

export interface IWarehouseRepository extends IBaseRepository<Warehouse> {
  findByCity(city: string): Promise<Warehouse[]>;
}
