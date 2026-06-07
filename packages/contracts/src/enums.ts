import { z } from 'zod';

export const ROLE = ['guest', 'buyer', 'seller', 'rider', 'warehouse', 'sub_admin', 'super_admin'] as const;
export type Role = (typeof ROLE)[number];
export const zRole = z.enum(ROLE);

export const USER_STATUS = ['active', 'pending_verification', 'suspended', 'banned'] as const;
export type UserStatus = (typeof USER_STATUS)[number];

export const LOCALE = ['fr', 'en'] as const;
export type Locale = (typeof LOCALE)[number];
export const zLocale = z.enum(LOCALE);

export const OTP_PURPOSE = ['verify_phone', 'verify_email', 'password_reset'] as const;
export type OtpPurpose = (typeof OTP_PURPOSE)[number];
export const zOtpPurpose = z.enum(OTP_PURPOSE);

export const APPROVAL_STATUS = ['pending', 'approved', 'rejected'] as const; // seller_profiles
export type ApprovalStatus = (typeof APPROVAL_STATUS)[number];

export const CITY = ['Kinshasa', 'Lubumbashi'] as const;
export type City = (typeof CITY)[number];
export const zCity = z.enum(CITY);

// Order item/headline statuses (full set; only labels are needed in P1 enums.json)
export const ORDER_STATUS = [
  'PENDING_PAYMENT',
  'PAID',
  'AUTO_PROCESSING',
  'AWAITING_SELLER_CONFIRMATION',
  'READY_FOR_PICKUP',
  'RIDER_ASSIGNED',
  'PICKED_UP',
  'AT_WAREHOUSE',
  'SORTED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'ON_HOLD',
  'FAILED_DELIVERY',
  'RETURN_REQUESTED',
  'RETURNED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];
