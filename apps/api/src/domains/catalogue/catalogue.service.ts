import { Injectable, Inject } from '@nestjs/common';
import type { Locale } from '@somba/contracts';
import type {
  ProductListItem,
  ProductDetail,
  CategoryDto,
  StorefrontDto,
  HomeFeedDto,
  ProductListQuery,
} from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IProductRepository, Product } from '../../datasource/interfaces/product.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import type { ICategoryRepository } from '../../datasource/interfaces/category.repository.interface';
import type { ISellerProfileRepository } from '../../datasource/interfaces/seller-profile.repository.interface';
import type { IUserRepository } from '../../datasource/interfaces/user.repository.interface';
import type { IBannerRepository } from '../../datasource/interfaces/banner.repository.interface';
import { AppError } from '../../utils/errors';

function pickTitle(p: Product, locale: Locale): string {
  if (locale === 'en') return p.titleEn ?? p.titleFr ?? '';
  return p.titleFr ?? p.titleEn ?? '';
}

function pickDesc(p: Product, locale: Locale): string {
  if (locale === 'en') return p.descriptionEn ?? p.descriptionFr ?? '';
  return p.descriptionFr ?? p.descriptionEn ?? '';
}

@Injectable()
export class CatalogueService {
  constructor(
    @Inject(REPO.PRODUCT) private readonly productRepo: IProductRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
    @Inject(REPO.CATEGORY) private readonly categoryRepo: ICategoryRepository,
    @Inject(REPO.SELLER_PROFILE) private readonly sellerProfileRepo: ISellerProfileRepository,
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    @Inject(REPO.BANNER) private readonly bannerRepo: IBannerRepository,
  ) {}

  async listProducts(query: ProductListQuery, locale: Locale): Promise<{ rows: ProductListItem[]; total: number }> {
    const { page, limit, categoryId, q } = query;
    const result = q
      ? await this.productRepo.search(q, { page, limit, categoryId })
      : await this.productRepo.findMany(
          { status: 'active', ...(categoryId ? { categoryId } : {}) } as Partial<Product>,
          { page, limit, sort: query.sort ?? 'createdAt:desc' },
        );

    const rows: ProductListItem[] = [];
    for (const p of result.rows) {
      if (p.deletedAt) continue;
      const variants = await this.variantRepo.findByProductId(p.id);
      const seller = await this.userRepo.findById(p.sellerId);
      rows.push({
        id: p.id,
        title: pickTitle(p, locale),
        basePrice: p.basePrice,
        compareAtPrice: p.compareAtPrice,
        image: p.images?.[0] ?? null,
        sellerId: p.sellerId,
        sellerName: seller?.name ?? '',
        categoryId: p.categoryId,
        rating: null,
        inStock: variants.some((v) => v.stockQty - v.reservedQty > 0),
      });
    }
    return { rows, total: result.total };
  }

  async getProduct(id: string, locale: Locale): Promise<ProductDetail> {
    const p = await this.productRepo.findById(id);
    if (!p || p.deletedAt || p.status !== 'active') throw new AppError('NOT_FOUND', 404);
    const variants = await this.variantRepo.findByProductId(id);
    const profile = await this.sellerProfileRepo.findOne({ userId: p.sellerId } as never);
    const seller = await this.userRepo.findById(p.sellerId);
    return {
      id: p.id,
      title: pickTitle(p, locale),
      description: pickDesc(p, locale),
      basePrice: p.basePrice,
      compareAtPrice: p.compareAtPrice,
      images: p.images ?? [],
      seller: { id: p.sellerId, name: seller?.name ?? '', slug: profile?.slug ?? null },
      categoryId: p.categoryId,
      variants: variants.map((v) => ({
        id: v.id,
        optionValues: v.optionValues,
        price: v.price,
        // NOTE: exposes AVAILABLE inventory (stockQty - reservedQty) under the
        // `stockQty` DTO field for storefront use. Rename to `available` deferred
        // to the catalogue-DTO freeze (P5) — see Fix plan round 1, F9.
        stockQty: v.stockQty - v.reservedQty,
        sku: v.sku,
      })),
      tags: p.tags ?? [],
    };
  }

  async listCategories(locale: Locale): Promise<CategoryDto[]> {
    const { rows } = await this.categoryRepo.findMany({ active: true } as never, { limit: 100, sort: 'displayOrder:asc' });
    return rows.map((c) => ({
      id: c.id,
      name: locale === 'en' ? c.nameEn : c.nameFr,
      slug: c.slug,
      parentId: c.parentId,
      icon: c.icon,
    }));
  }

  async getStoreBySlug(slug: string, locale: Locale): Promise<StorefrontDto> {
    const profile = await this.sellerProfileRepo.findOne({ slug } as never);
    if (!profile || !profile.published || profile.approvalStatus !== 'approved') {
      throw new AppError('NOT_FOUND', 404);
    }
    const { rows } = await this.productRepo.findMany(
      { sellerId: profile.userId, status: 'active' } as Partial<Product>,
      { limit: 50 },
    );
    const products = await Promise.all(
      rows.map(async (p) => {
        const variants = await this.variantRepo.findByProductId(p.id);
        return {
          id: p.id,
          title: pickTitle(p, locale),
          basePrice: p.basePrice,
          compareAtPrice: p.compareAtPrice,
          image: p.images?.[0] ?? null,
          sellerId: p.sellerId,
          sellerName: profile.businessName,
          categoryId: p.categoryId,
          rating: null,
          inStock: variants.some((v) => v.stockQty - v.reservedQty > 0),
        };
      }),
    );
    return {
      slug: profile.slug!,
      businessName: profile.businessName,
      tagline: locale === 'en' ? profile.taglineEn : profile.taglineFr,
      description: locale === 'en' ? profile.descriptionEn : profile.descriptionFr,
      logo: profile.logo,
      banner: profile.banner,
      products,
    };
  }

  async search(q: string, locale: Locale, page = 1, limit = 20): Promise<{ rows: ProductListItem[]; total: number }> {
    return this.listProducts({ q, page, limit }, locale);
  }

  async listDeals(locale: Locale, page = 1, limit = 20): Promise<{ rows: ProductListItem[]; total: number }> {
    const { rows: all } = await this.productRepo.findMany({ status: 'active' } as Partial<Product>, {
      limit: 200,
      sort: 'createdAt:desc',
    });
    const deals = all.filter(
      (p) =>
        !p.deletedAt &&
        ((p.compareAtPrice != null && p.compareAtPrice > p.basePrice) ||
          (p.tags ?? []).includes('deal')),
    );
    const total = deals.length;
    const start = (page - 1) * limit;
    const slice = deals.slice(start, start + limit);
    const rows: ProductListItem[] = [];
    for (const p of slice) {
      const variants = await this.variantRepo.findByProductId(p.id);
      const seller = await this.userRepo.findById(p.sellerId);
      rows.push({
        id: p.id,
        title: pickTitle(p, locale),
        basePrice: p.basePrice,
        compareAtPrice: p.compareAtPrice,
        image: p.images?.[0] ?? null,
        sellerId: p.sellerId,
        sellerName: seller?.name ?? '',
        categoryId: p.categoryId,
        rating: null,
        inStock: variants.some((v) => v.stockQty - v.reservedQty > 0),
      });
    }
    return { rows, total };
  }

  async homeFeed(locale: Locale): Promise<HomeFeedDto> {
    const categories = await this.listCategories(locale);
    const { rows: featured } = await this.listProducts({ page: 1, limit: 8 }, locale);
    const { rows: banners } = await this.bannerRepo.findMany({ active: true } as never, { limit: 10, sort: 'position:asc' });
    return {
      banners: banners.map((b) => ({
        id: b.id,
        image: b.image,
        title: locale === 'en' ? b.titleEn : b.titleFr,
        linkTarget: b.linkTarget,
      })),
      categories,
      featured,
    };
  }
}
