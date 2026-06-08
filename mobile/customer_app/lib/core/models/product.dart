/// Mirrors ProductListItem from packages/contracts/src/dto/catalogue.dto.ts
class ProductListItem {
  final String id;
  final String title;
  final double basePrice;
  final double? compareAtPrice;
  final String? image;
  final String sellerId;
  final String sellerName;
  final String categoryId;
  final double? rating;
  final bool inStock;

  const ProductListItem({
    required this.id,
    required this.title,
    required this.basePrice,
    this.compareAtPrice,
    this.image,
    required this.sellerId,
    required this.sellerName,
    required this.categoryId,
    this.rating,
    required this.inStock,
  });

  factory ProductListItem.fromJson(Map<String, dynamic> json) => ProductListItem(
        id: json['id'] as String,
        title: json['title'] as String,
        basePrice: (json['basePrice'] as num).toDouble(),
        compareAtPrice: json['compareAtPrice'] != null
            ? (json['compareAtPrice'] as num).toDouble()
            : null,
        image: json['image'] as String?,
        sellerId: json['sellerId'] as String,
        sellerName: json['sellerName'] as String,
        categoryId: json['categoryId'] as String,
        rating: json['rating'] != null ? (json['rating'] as num).toDouble() : null,
        inStock: json['inStock'] as bool? ?? true,
      );
}

/// Mirrors ProductDetail from catalogue.dto.ts
class ProductDetail {
  final String id;
  final String title;
  final String description;
  final double basePrice;
  final double? compareAtPrice;
  final List<String> images;
  final String sellerName;
  final String sellerId;
  final String categoryId;
  final List<ProductVariant> variants;
  final List<String> tags;

  const ProductDetail({
    required this.id,
    required this.title,
    required this.description,
    required this.basePrice,
    this.compareAtPrice,
    required this.images,
    required this.sellerName,
    required this.sellerId,
    required this.categoryId,
    required this.variants,
    required this.tags,
  });

  factory ProductDetail.fromJson(Map<String, dynamic> json) {
    final seller = json['seller'] as Map<String, dynamic>? ?? {};
    return ProductDetail(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String? ?? '',
      basePrice: (json['basePrice'] as num).toDouble(),
      compareAtPrice: json['compareAtPrice'] != null
          ? (json['compareAtPrice'] as num).toDouble()
          : null,
      images: (json['images'] as List<dynamic>?)?.cast<String>() ?? [],
      sellerName: seller['name'] as String? ?? '',
      sellerId: seller['id'] as String? ?? '',
      categoryId: json['categoryId'] as String? ?? '',
      variants: (json['variants'] as List<dynamic>?)
              ?.map((v) => ProductVariant.fromJson(v as Map<String, dynamic>))
              .toList() ??
          [],
      tags: (json['tags'] as List<dynamic>?)?.cast<String>() ?? [],
    );
  }

  ProductVariant? get firstAvailableVariant =>
      variants.where((v) => v.stockQty > 0).firstOrNull ?? variants.firstOrNull;
}

/// Mirrors VariantDto
class ProductVariant {
  final String id;
  final Map<String, String> optionValues;
  final double price;
  final int stockQty;
  final String? sku;

  const ProductVariant({
    required this.id,
    required this.optionValues,
    required this.price,
    required this.stockQty,
    this.sku,
  });

  factory ProductVariant.fromJson(Map<String, dynamic> json) => ProductVariant(
        id: json['id'] as String,
        optionValues: (json['optionValues'] as Map<String, dynamic>?)
                ?.map((k, v) => MapEntry(k, v.toString())) ??
            {},
        price: (json['price'] as num).toDouble(),
        stockQty: (json['stockQty'] as num?)?.toInt() ?? 0,
        sku: json['sku'] as String?,
      );
}
