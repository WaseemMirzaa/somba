/// Mirrors CartItemDto from packages/contracts/src/dto/cart.dto.ts
class CartItem {
  final String id;
  final String variantId;
  final String productId;
  final String title;
  final String sellerId;
  final String sellerName;
  final Map<String, String> optionValues;
  final int qty;
  final double unitPrice;
  final double lineTotal;

  const CartItem({
    required this.id,
    required this.variantId,
    required this.productId,
    required this.title,
    required this.sellerId,
    required this.sellerName,
    required this.optionValues,
    required this.qty,
    required this.unitPrice,
    required this.lineTotal,
  });

  factory CartItem.fromJson(Map<String, dynamic> json) => CartItem(
        id: json['id'] as String,
        variantId: json['variantId'] as String,
        productId: json['productId'] as String,
        title: json['title'] as String,
        sellerId: json['sellerId'] as String,
        sellerName: json['sellerName'] as String,
        optionValues: (json['optionValues'] as Map<String, dynamic>?)
                ?.map((k, v) => MapEntry(k, v.toString())) ??
            {},
        qty: (json['qty'] as num).toInt(),
        unitPrice: (json['unitPrice'] as num).toDouble(),
        lineTotal: (json['lineTotal'] as num).toDouble(),
      );
}

/// Mirrors CartDto
class Cart {
  final String id;
  final List<CartItem> items;
  final double subtotal;
  final double discount;
  final String? promoCode;
  final double total;

  const Cart({
    required this.id,
    required this.items,
    required this.subtotal,
    required this.discount,
    this.promoCode,
    required this.total,
  });

  factory Cart.fromJson(Map<String, dynamic> json) => Cart(
        id: json['id'] as String,
        items: (json['items'] as List<dynamic>?)
                ?.map((i) => CartItem.fromJson(i as Map<String, dynamic>))
                .toList() ??
            [],
        subtotal: (json['subtotal'] as num).toDouble(),
        discount: (json['discount'] as num).toDouble(),
        promoCode: json['promoCode'] as String?,
        total: (json['total'] as num).toDouble(),
      );

  int get totalQty => items.fold(0, (sum, i) => sum + i.qty);
}
