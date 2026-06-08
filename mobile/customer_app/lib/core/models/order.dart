/// Mirrors OrderItemDto from packages/contracts/src/dto/order.dto.ts
class OrderItem {
  final String id;
  final String sellerId;
  final String variantId;
  final String productTitle;
  final int qty;
  final double unitPrice;
  final String itemStatus;

  const OrderItem({
    required this.id,
    required this.sellerId,
    required this.variantId,
    required this.productTitle,
    required this.qty,
    required this.unitPrice,
    required this.itemStatus,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) => OrderItem(
        id: json['id'] as String,
        sellerId: json['sellerId'] as String,
        variantId: json['variantId'] as String,
        productTitle: json['productTitle'] as String,
        qty: (json['qty'] as num).toInt(),
        unitPrice: (json['unitPrice'] as num).toDouble(),
        itemStatus: json['itemStatus'] as String? ?? 'pending',
      );
}

/// Mirrors OrderDto
class Order {
  final String id;
  final String status;
  final double subtotal;
  final double discount;
  final double deliveryFee;
  final double total;
  final String currency;
  final List<OrderItem> items;
  final String createdAt;
  final String? paymentProvider;
  final String? paymentStatus;

  const Order({
    required this.id,
    required this.status,
    required this.subtotal,
    required this.discount,
    required this.deliveryFee,
    required this.total,
    required this.currency,
    required this.items,
    required this.createdAt,
    this.paymentProvider,
    this.paymentStatus,
  });

  factory Order.fromJson(Map<String, dynamic> json) => Order(
        id: json['id'] as String,
        status: json['status'] as String? ?? 'pending',
        subtotal: (json['subtotal'] as num).toDouble(),
        discount: (json['discount'] as num).toDouble(),
        deliveryFee: (json['deliveryFee'] as num).toDouble(),
        total: (json['total'] as num).toDouble(),
        currency: json['currency'] as String? ?? 'USD',
        items: (json['items'] as List<dynamic>?)
                ?.map((i) => OrderItem.fromJson(i as Map<String, dynamic>))
                .toList() ??
            [],
        createdAt: json['createdAt'] as String,
        paymentProvider: json['paymentProvider'] as String?,
        paymentStatus: json['paymentStatus'] as String?,
      );
}
