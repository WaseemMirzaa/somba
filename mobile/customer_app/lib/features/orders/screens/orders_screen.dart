import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/models/order.dart';
import '../../../core/stores/session_store.dart';
import '../../auth/screens/login_screen.dart';

class OrdersScreen extends StatelessWidget {
  const OrdersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final session = SessionProvider.of(context);
    if (!session.isAuthenticated) {
      return _GuestOrdersView();
    }
    return const _AuthenticatedOrdersView();
  }
}

class _GuestOrdersView extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBg,
        elevation: 0,
        title: Text('Orders', style: tt.titleLarge),
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(SombaTokens.space8),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.receipt_long_outlined, size: 64, color: SombaTokens.colorMuted),
              SizedBox(height: SombaTokens.space4),
              Text(
                'Sign in to view your orders',
                style: tt.titleMedium?.copyWith(color: SombaTokens.colorInk),
                textAlign: TextAlign.center,
              ),
              SizedBox(height: SombaTokens.space8),
              ElevatedButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
                ),
                child: const Text('Sign In'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AuthenticatedOrdersView extends StatefulWidget {
  const _AuthenticatedOrdersView();

  @override
  State<_AuthenticatedOrdersView> createState() => _AuthenticatedOrdersViewState();
}

class _AuthenticatedOrdersViewState extends State<_AuthenticatedOrdersView> {
  List<Order> _orders = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchOrders();
  }

  Future<void> _fetchOrders() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = SessionProvider.of(context).api;
    try {
      final data = await api.get('/orders');
      if (!mounted) return;

      List<dynamic> items;
      if (data is List) {
        items = data;
      } else if (data is Map<String, dynamic> && data['data'] is List) {
        items = data['data'] as List<dynamic>;
      } else {
        items = [];
      }

      setState(() {
        _orders = items
            .whereType<Map<String, dynamic>>()
            .map(Order.fromJson)
            .toList();
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBg,
        elevation: 0,
        title: Text('Orders', style: tt.titleLarge),
      ),
      body: _buildBody(tt),
    );
  }

  Widget _buildBody(TextTheme tt) {
    if (_loading) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(SombaTokens.colorAccent),
        ),
      );
    }
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.wifi_off_rounded, size: 48, color: SombaTokens.colorMuted),
            SizedBox(height: SombaTokens.space3),
            Text(_error!, style: const TextStyle(color: SombaTokens.colorMuted)),
            SizedBox(height: SombaTokens.space4),
            ElevatedButton(onPressed: _fetchOrders, child: const Text('Retry')),
          ],
        ),
      );
    }
    if (_orders.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.receipt_long_outlined, size: 64, color: SombaTokens.colorMuted),
            SizedBox(height: SombaTokens.space4),
            Text(
              'No orders yet',
              style: tt.titleMedium?.copyWith(color: SombaTokens.colorMuted),
            ),
            SizedBox(height: SombaTokens.space2),
            Text(
              'Your past orders will appear here',
              style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _fetchOrders,
      color: SombaTokens.colorAccent,
      child: ListView.separated(
        padding: const EdgeInsets.all(SombaTokens.space4),
        itemCount: _orders.length,
        separatorBuilder: (_, __) => SizedBox(height: SombaTokens.space3),
        itemBuilder: (_, i) => _OrderCard(order: _orders[i]),
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  final Order order;

  const _OrderCard({required this.order});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    final status = order.status;
    final (statusColor, statusBg) = _statusColors(status);

    // Format date: createdAt is ISO-8601 string
    String displayDate = order.createdAt;
    try {
      final dt = DateTime.parse(order.createdAt).toLocal();
      displayDate =
          '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
    } catch (_) {}

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(SombaTokens.space5),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Order #${order.id.length > 12 ? order.id.substring(order.id.length - 8) : order.id}',
                    style: tt.titleSmall?.copyWith(color: SombaTokens.colorInk),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: SombaTokens.space3,
                    vertical: SombaTokens.space1,
                  ),
                  decoration: BoxDecoration(
                    color: statusBg,
                    borderRadius: BorderRadius.circular(SombaTokens.radiusPill),
                  ),
                  child: Text(
                    _statusLabel(status),
                    style: tt.labelSmall?.copyWith(color: statusColor),
                  ),
                ),
              ],
            ),
            SizedBox(height: SombaTokens.space2),
            Text(
              displayDate,
              style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
            ),
            SizedBox(height: SombaTokens.space3),
            Divider(color: SombaTokens.colorLine, height: 1),
            SizedBox(height: SombaTokens.space3),
            // Item summaries
            ...order.items.take(3).map(
                  (item) => Padding(
                    padding: const EdgeInsets.only(bottom: SombaTokens.space2),
                    child: Row(
                      children: [
                        Text(
                          '${item.qty}×',
                          style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
                        ),
                        SizedBox(width: SombaTokens.space2),
                        Expanded(
                          child: Text(
                            item.productTitle,
                            style: tt.bodySmall?.copyWith(color: SombaTokens.colorInk),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        Text(
                          '\$${(item.unitPrice * item.qty).toStringAsFixed(2)}',
                          style: tt.bodySmall?.copyWith(color: SombaTokens.colorInk),
                        ),
                      ],
                    ),
                  ),
                ),
            if (order.items.length > 3)
              Text(
                '+${order.items.length - 3} more item${order.items.length - 3 > 1 ? 's' : ''}',
                style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
              ),
            SizedBox(height: SombaTokens.space3),
            Divider(color: SombaTokens.colorLine, height: 1),
            SizedBox(height: SombaTokens.space3),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Total',
                  style: tt.labelLarge?.copyWith(color: SombaTokens.colorInk),
                ),
                Text(
                  '${order.currency} ${order.total.toStringAsFixed(2)}',
                  style: tt.titleSmall?.copyWith(
                    color: SombaTokens.colorAccent,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  (Color, Color) _statusColors(String status) {
    switch (status.toLowerCase()) {
      case 'delivered':
        return (SombaTokens.colorSuccess, SombaTokens.colorSuccessSoft);
      case 'cancelled':
      case 'refunded':
        return (SombaTokens.colorDanger, SombaTokens.colorDangerSoft);
      case 'shipped':
      case 'in_transit':
        return (SombaTokens.colorInfo, SombaTokens.colorInfoSoft);
      case 'pending':
      case 'payment_pending':
        return (SombaTokens.colorWarning, SombaTokens.colorWarningSoft);
      default:
        return (SombaTokens.colorNeutral, SombaTokens.colorNeutralSoft);
    }
  }

  String _statusLabel(String status) {
    switch (status.toLowerCase()) {
      case 'pending':
        return 'Pending';
      case 'payment_pending':
        return 'Awaiting Payment';
      case 'confirmed':
        return 'Confirmed';
      case 'shipped':
        return 'Shipped';
      case 'in_transit':
        return 'In Transit';
      case 'delivered':
        return 'Delivered';
      case 'cancelled':
        return 'Cancelled';
      case 'refunded':
        return 'Refunded';
      default:
        return status;
    }
  }
}
