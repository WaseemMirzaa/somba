import { z } from 'zod';
import { zCity } from '../enums';

export const zAddressReq = z.object({
  label: z.string().max(60).optional(),
  recipient: z.string().min(2).max(160),
  phone: z.string().regex(/^\+243\d{9}$/),
  city: zCity,
  commune: z.string().min(1).max(80),
  street: z.string().min(1).max(190),
  landmark: z.string().max(190).optional(),
  geoLat: z.number().min(-90).max(90),
  geoLong: z.number().min(-180).max(180),
  isDefault: z.boolean().default(false),
});

export type AddressReq = z.infer<typeof zAddressReq>;

// Address response type mirrors the DB columns (camelCase)
export interface Address {
  id: string;
  userId: string;
  label: string | null;
  recipient: string;
  phone: string;
  city: string;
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
