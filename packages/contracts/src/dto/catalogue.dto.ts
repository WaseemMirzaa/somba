import { z } from 'zod';

export const zProductListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  categoryId: z.string().optional(),
  sellerId: z.string().optional(),
  q: z.string().optional(),
  sort: z.string().optional(),
});

export type ProductListQuery = z.infer<typeof zProductListQuery>;

export interface ProductListItem {
  id: string;
  title: string;
  basePrice: number;
  compareAtPrice: number | null;
  image: string | null;
  sellerId: string;
  sellerName: string;
  categoryId: string;
  rating: number | null;
  inStock: boolean;
}

export interface ProductDetail {
  id: string;
  title: string;
  description: string;
  basePrice: number;
  compareAtPrice: number | null;
  images: string[];
  seller: { id: string; name: string; slug: string | null };
  categoryId: string;
  variants: VariantDto[];
  tags: string[];
}

export interface VariantDto {
  id: string;
  optionValues: Record<string, string>;
  price: number;
  stockQty: number;
  sku: string | null;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  icon: string | null;
}

export interface StorefrontDto {
  slug: string;
  businessName: string;
  tagline: string | null;
  description: string | null;
  logo: string | null;
  banner: string | null;
  products: ProductListItem[];
}

export interface HomeFeedDto {
  banners: { id: string; image: string; title: string | null; linkTarget: string | null }[];
  categories: CategoryDto[];
  featured: ProductListItem[];
}
