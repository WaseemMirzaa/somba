/// Local model for a rider delivery task — mirrors RiderTaskDto from the API.
class RiderTask {
  final String id;
  final String type; // 'pickup' | 'delivery'
  final String? orderItemId;
  final String? batchId;
  final String? riderId;
  final String status; // 'pending'|'accepted'|'collected'|'at_warehouse'|'out_for_delivery'|'delivered'|'failed'
  final int? sequenceNo;
  final Map<String, dynamic>? proof;
  final String? failReason;
  final int attempts;
  final String? assignedAt;
  final String createdAt;

  const RiderTask({
    required this.id,
    required this.type,
    this.orderItemId,
    this.batchId,
    this.riderId,
    required this.status,
    this.sequenceNo,
    this.proof,
    this.failReason,
    required this.attempts,
    this.assignedAt,
    required this.createdAt,
  });

  factory RiderTask.fromJson(Map<String, dynamic> json) => RiderTask(
        id: json['id'] as String,
        type: json['type'] as String? ?? 'delivery',
        orderItemId: json['orderItemId'] as String?,
        batchId: json['batchId'] as String?,
        riderId: json['riderId'] as String?,
        status: json['status'] as String? ?? 'pending',
        sequenceNo: json['sequenceNo'] as int?,
        proof: json['proof'] as Map<String, dynamic>?,
        failReason: json['failReason'] as String?,
        attempts: (json['attempts'] as num?)?.toInt() ?? 0,
        assignedAt: json['assignedAt'] as String?,
        createdAt: json['createdAt'] as String? ?? '',
      );

  bool get isPickup => type == 'pickup';
  bool get isDelivery => type == 'delivery';
  bool get isPending => status == 'pending';
  bool get isAccepted => status == 'accepted';
  bool get isCollected => status == 'collected';
  bool get isAtWarehouse => status == 'at_warehouse';
  bool get isOutForDelivery => status == 'out_for_delivery';
  bool get isDelivered => status == 'delivered';
  bool get isFailed => status == 'failed';
  bool get isTerminal => isDelivered || isFailed;
}

/// COD summary for the rider's current shift.
class CodSummary {
  final String shiftDate;
  final double amountExpected;
  final List<CodDelivery> deliveries;

  const CodSummary({
    required this.shiftDate,
    required this.amountExpected,
    required this.deliveries,
  });

  factory CodSummary.fromJson(Map<String, dynamic> json) => CodSummary(
        shiftDate: json['shiftDate'] as String? ?? '',
        amountExpected: (json['amountExpected'] as num?)?.toDouble() ?? 0,
        deliveries: (json['deliveries'] as List<dynamic>?)
                ?.map((e) => CodDelivery.fromJson(e as Map<String, dynamic>))
                .toList() ??
            [],
      );
}

class CodDelivery {
  final String taskId;
  final String? orderItemId;
  final double amountExpected;
  final double? amountCollected;

  const CodDelivery({
    required this.taskId,
    this.orderItemId,
    required this.amountExpected,
    this.amountCollected,
  });

  factory CodDelivery.fromJson(Map<String, dynamic> json) => CodDelivery(
        taskId: json['taskId'] as String,
        orderItemId: json['orderItemId'] as String?,
        amountExpected: (json['amountExpected'] as num?)?.toDouble() ?? 0,
        amountCollected: (json['amountCollected'] as num?)?.toDouble(),
      );
}
