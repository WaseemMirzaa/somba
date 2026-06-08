import { Injectable, Inject } from '@nestjs/common';
import type {
  ReturnDto,
  OverrideReq,
  ResolveReturnReq,
  CodRemittanceDto,
  PublicUser,
  ApprovalStatus,
} from '@somba/contracts';
import { ReturnService } from '../fulfilment/return.service';
import { CodReconciliationService } from '../finance/cod-reconciliation.service';
import { PayoutService } from '../finance/payout.service';
import { AnalyticsService } from '../finance/analytics.service';
import { DisputeService } from '../disputes/dispute.service';
import { ReviewService } from '../reviews/review.service';
import type { AdminAnalyticsQuery, PayoutRejectReq } from '@somba/contracts';
import { OrderEngineService } from '../../engine/order-engine.service';
import { AppError } from '../../utils/errors';
import { REPO } from '../../config/constants';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { ISellerProfileRepository, SellerProfile } from '../../datasource/interfaces/seller-profile.repository.interface';
import type { IUserRepository, User } from '../../datasource/interfaces/user.repository.interface';
import type { IPlatformSettingRepository, PlatformSetting } from '../../datasource/interfaces/platform-setting.repository.interface';
import type { IPromoCodeRepository, PromoCode } from '../../datasource/interfaces/promo-code.repository.interface';
import type { ICategoryRepository, Category } from '../../datasource/interfaces/category.repository.interface';
import type { IBannerRepository, Banner } from '../../datasource/interfaces/banner.repository.interface';
import type { IAuditRepository, AuditLog } from '../../datasource/interfaces/audit.repository.interface';
import { parsePaging } from '../../utils/pagination';

@Injectable()
export class AdminService {
  constructor(
    private readonly returnService: ReturnService,
    private readonly codReconciliation: CodReconciliationService,
    private readonly payoutService: PayoutService,
    private readonly analyticsService: AnalyticsService,
    private readonly disputeService: DisputeService,
    private readonly reviewService: ReviewService,
    private readonly orderEngine: OrderEngineService,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.SELLER_PROFILE) private readonly sellerProfileRepo: ISellerProfileRepository,
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
    @Inject(REPO.PROMO_CODE) private readonly promoRepo: IPromoCodeRepository,
    @Inject(REPO.CATEGORY) private readonly categoryRepo: ICategoryRepository,
    @Inject(REPO.BANNER) private readonly bannerRepo: IBannerRepository,
    @Inject(REPO.AUDIT) private readonly auditRepo: IAuditRepository,
  ) {}

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      language: user.language,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      mustSetPassword: user.mustSetPassword,
      createdAt: user.createdAt,
    };
  }

  async resolveReturn(actorId: string, returnId: string, dto: ResolveReturnReq): Promise<ReturnDto> {
    return this.returnService.adminResolve(actorId, returnId, dto);
  }

  async listReturns(filter?: { status?: string; page?: number; limit?: number }) {
    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const rows = await this.returnService.adminListReturns({ ...filter, page, limit });
    const all = await this.returnService.adminListReturns({ status: filter?.status, page: 1, limit: 500 });
    return { rows, total: all.length };
  }

  async overrideOrder(actorId: string, orderId: string, dto: OverrideReq) {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('NOT_FOUND', 404);
    if (item.orderId !== orderId) throw new AppError('NOT_FOUND', 404);
    await this.orderEngine.override(dto.orderItemId, dto.toStatus, { actorId }, dto.reason);
    return (await this.orderItemRepo.findById(dto.orderItemId))!;
  }

  async listCodRemittances(filter?: { status?: string; page?: number; limit?: number }) {
    const all = await this.codReconciliation.listRemittances({ ...filter, page: 1, limit: 500 });
    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const total = all.length;
    const offset = (page - 1) * limit;
    return { rows: all.slice(offset, offset + limit) as CodRemittanceDto[], total };
  }

  listPayouts(query: { status?: string; page?: string; limit?: string }) {
    return this.payoutService.listAdmin(query);
  }

  approvePayout(actorId: string, payoutId: string) {
    return this.payoutService.approve(actorId, payoutId);
  }

  payPayout(payoutId: string) {
    return this.payoutService.markPaid(payoutId);
  }

  rejectPayout(payoutId: string, dto: PayoutRejectReq) {
    return this.payoutService.reject(payoutId, dto);
  }

  getAnalytics(query: AdminAnalyticsQuery) {
    return this.analyticsService.adminAnalytics(query);
  }

  // ── Sellers ─────────────────────────────────────────────────────────────────

  async listSellers(status?: ApprovalStatus) {
    const { rows } = await this.sellerProfileRepo.findMany({}, { limit: 500 });
    let filtered = rows;
    if (status) filtered = filtered.filter((s) => s.approvalStatus === status);
    return { rows: filtered, total: filtered.length };
  }

  async approveSeller(actorId: string, profileId: string): Promise<SellerProfile> {
    const profile = await this.sellerProfileRepo.findById(profileId);
    if (!profile) throw new AppError('NOT_FOUND', 404);
    return this.sellerProfileRepo.update(profileId, {
      approvalStatus: 'approved',
      rejectionReason: null,
    } as never);
  }

  async rejectSeller(profileId: string, reason: string): Promise<SellerProfile> {
    const profile = await this.sellerProfileRepo.findById(profileId);
    if (!profile) throw new AppError('NOT_FOUND', 404);
    return this.sellerProfileRepo.update(profileId, {
      approvalStatus: 'rejected',
      rejectionReason: reason,
      published: false,
    } as never);
  }

  // ── Users ─────────────────────────────────────────────────────────────────

  async listUsers(query: { role?: string; status?: string; page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    const { rows: all } = await this.userRepo.findMany({}, { limit: 500 });
    let filtered = all;
    if (query.role) filtered = filtered.filter((u) => u.role === query.role);
    if (query.status) filtered = filtered.filter((u) => u.status === query.status);
    const total = filtered.length;
    const start = (page - 1) * limit;
    return {
      rows: filtered.slice(start, start + limit).map((u) => this.toPublicUser(u)),
      total,
    };
  }

  async suspendUser(id: string, reason: string): Promise<PublicUser> {
    const user = await this.userRepo.findById(id);
    if (!user) throw new AppError('NOT_FOUND', 404);
    const updated = await this.userRepo.update(id, { status: 'suspended', suspensionReason: reason } as never);
    return this.toPublicUser(updated);
  }

  async unsuspendUser(id: string): Promise<PublicUser> {
    const user = await this.userRepo.findById(id);
    if (!user) throw new AppError('NOT_FOUND', 404);
    const updated = await this.userRepo.update(id, { status: 'active', suspensionReason: null } as never);
    return this.toPublicUser(updated);
  }

  async banUser(id: string): Promise<PublicUser> {
    const user = await this.userRepo.findById(id);
    if (!user) throw new AppError('NOT_FOUND', 404);
    const updated = await this.userRepo.update(id, { status: 'banned' } as never);
    return this.toPublicUser(updated);
  }

  // ── Settings ──────────────────────────────────────────────────────────────

  async listSettings(): Promise<PlatformSetting[]> {
    const { rows } = await this.settingsRepo.findMany({}, { limit: 100 });
    return rows;
  }

  async updateSetting(actorId: string, key: string, value: unknown): Promise<PlatformSetting> {
    const existing = await this.settingsRepo.findOne({ settingKey: key } as never);
    if (existing) {
      return this.settingsRepo.update(existing.id, {
        value: value as Record<string, unknown>,
        updatedBy: actorId,
        updatedAt: new Date().toISOString(),
      } as never);
    }
    return this.settingsRepo.create({
      settingKey: key,
      value: value as Record<string, unknown>,
      updatedBy: actorId,
      updatedAt: new Date().toISOString(),
    } as never);
  }

  // ── Promos ────────────────────────────────────────────────────────────────

  async listPromos() {
    const { rows } = await this.promoRepo.findMany({}, { limit: 200 });
    return { rows, total: rows.length };
  }

  async createPromo(body: Omit<PromoCode, 'id' | 'usedCount' | 'createdAt'>): Promise<PromoCode> {
    return this.promoRepo.create({ ...body, usedCount: 0 } as never);
  }

  async updatePromo(id: string, patch: Partial<PromoCode>): Promise<PromoCode> {
    return this.promoRepo.update(id, patch as never);
  }

  async deletePromo(id: string): Promise<void> {
    await this.promoRepo.softDelete(id);
  }

  // ── Categories ────────────────────────────────────────────────────────────

  async createCategory(body: {
    nameFr: string;
    nameEn: string;
    slug: string;
    parentId?: string | null;
    icon?: string | null;
  }) {
    const row = await this.categoryRepo.create({
      nameFr: body.nameFr,
      nameEn: body.nameEn,
      slug: body.slug,
      parentId: body.parentId ?? null,
      icon: body.icon ?? null,
      displayOrder: 0,
      active: true,
    } as never);
    return {
      id: row.id,
      name: row.nameEn,
      slug: row.slug,
      parentId: row.parentId,
      icon: row.icon,
      displayOrder: row.displayOrder,
      active: row.active,
    };
  }

  async updateCategory(id: string, patch: Partial<Category>): Promise<Category> {
    return this.categoryRepo.update(id, patch as never);
  }

  async deleteCategory(id: string): Promise<void> {
    await this.categoryRepo.softDelete(id);
  }

  // ── Banners ───────────────────────────────────────────────────────────────

  async listBanners(): Promise<Banner[]> {
    const { rows } = await this.bannerRepo.findMany({}, { limit: 100 });
    return rows;
  }

  async createBanner(body: Omit<Banner, 'id' | 'createdAt'>): Promise<Banner> {
    return this.bannerRepo.create(body as never);
  }

  async updateBanner(id: string, patch: Partial<Banner>): Promise<Banner> {
    return this.bannerRepo.update(id, patch as never);
  }

  async deleteBanner(id: string): Promise<void> {
    await this.bannerRepo.softDelete(id);
  }

  // ── Disputes / reviews / audit ────────────────────────────────────────────

  listDisputes(query: { page?: string; limit?: string }) {
    return this.disputeService.adminList(query);
  }

  resolveDispute(id: string, resolution: string) {
    return this.disputeService.adminResolve(id, resolution);
  }

  listReviews(query: { page?: string; limit?: string }) {
    return this.reviewService.adminList(query);
  }

  hideReview(id: string) {
    return this.reviewService.hide(id);
  }

  async listAuditLog(query: { page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    const { rows: all } = await this.auditRepo.findMany({}, { limit: 500, sort: '-createdAt' });
    const total = all.length;
    const start = (page - 1) * limit;
    const rows = all.slice(start, start + limit).map((e: AuditLog) => ({
      id: e.id,
      actor: e.actorId ?? 'system',
      action: e.action,
      entity: e.entity,
      entityId: e.entityId ?? '',
      meta: e.after as Record<string, unknown> | null,
      createdAt: e.createdAt,
    }));
    return { rows, total };
  }
}
