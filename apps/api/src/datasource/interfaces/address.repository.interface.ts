import type { City } from '@somba/contracts';
import type { IBaseRepository } from './base.repository.interface';

export interface Address {
  id: string;
  userId: string;
  label: string | null;
  recipient: string;
  phone: string;
  city: City;
  commune: string;
  street: string;
  landmark: string | null;
  geoLat: number;
  geoLong: number;
  zoneId: string | null;
  isDefault: boolean;
  createdAt: string;
  deletedAt: string | null;
}

export interface IAddressRepository extends IBaseRepository<Address> {}
