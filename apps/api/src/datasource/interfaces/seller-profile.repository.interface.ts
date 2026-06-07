import type { ApprovalStatus, City } from '@somba/contracts';
import type { IBaseRepository } from './base.repository.interface';

export interface SellerProfile {
  id: string;
  userId: string;
  businessName: string;
  ownerName: string;
  businessType: string | null;
  contactPhone: string;
  city: City;
  address: string;
  payoutDetails: Record<string, unknown>;
  slug: string | null;
  logo: string | null;
  banner: string | null;
  descriptionFr: string | null;
  descriptionEn: string | null;
  taglineFr: string | null;
  taglineEn: string | null;
  accentColour: string | null;
  layout: 'grid' | 'list';
  socialLinks: Record<string, unknown> | null;
  approvalStatus: ApprovalStatus;
  rejectionReason: string | null;
  published: boolean;
  createdAt: string;
}

export interface ISellerProfileRepository extends IBaseRepository<SellerProfile> {}
