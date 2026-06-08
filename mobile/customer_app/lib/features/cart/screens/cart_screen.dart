import 'package:flutter/material.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/stores/cart_store.dart';
import '../../../core/models/cart.dart';
import '../../auth/screens/login_screen.dart';
import '../../checkout/screens/checkout_screen.dart';

class CartScreen extends StatelessWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final session = SessionProvider.of(context);

    if (!session.isAuthenticated) {
      return _GuestCartView();
    }
    return const _AuthenticatedCartView();
  }
}

class _GuestCartView extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBg,
        elevation: 0,
        title: Text('Cart', style: tt.titleLarge),
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(SombaTokens.space8),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.shopping_cart_outlined,
                size: 64,
                color: SombaTokens.colorMuted,
              ),
              SizedBox(height: SombaTokens.space4),
              Text(
                'Sign in to view your cart',
                style: tt.titleMedium?.copyWith(color: SombaTokens.colorInk),
                textAlign: TextAlign.center,
              ),
              SizedBox(height: SombaTokens.space2),
              Text(
                'Your saved items will appear here',
                style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted),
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

class _AuthenticatedCartView extends StatefulWidget {
  const _AuthenticatedCartView();

  @override
  State<_AuthenticatedCartView> createState() => _AuthenticatedCartViewState();
}

class _AuthenticatedCartViewState extends State<_AuthenticatedCartView> {
  @override
  void initState() {
    super.initState();
    // Refresh cart when this tab is shown
    WidgetsBinding.instance.addPostFrameCallback((_) {
      CartProvider.of(context).fetchCart();
    });
  }

  @override
  Widget build(BuildContext context) {
    final cart = CartProvider.of(context);
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBg,
        elevation: 0,
        title: Text('Cart', style: tt.titleLarge),
        actions: [
          if (cart.cart != null && cart.cart!.items.isNotEmpty)
            TextButton(
              onPressed: () async {
                final confirm = await showDialog<bool>(
                  context: context,
                  builder: (_) => AlertDialog(
                    title: const Text('Clear Cart'),
                    content: const Text('Remove all items from cart?'),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(context, false),
                        child: const Text('Cancel'),
                      ),
                      TextButton(
                        onPressed: () => Navigator.pop(context, true),
                        child: Text(
                          'Clear',
                          style: TextStyle(color: SombaTokens.colorDanger),
                        ),
                      ),
                    ],
                  ),
                );
                if (confirm == true && mounted) {
                  final items = List<CartItem>.from(cart.cart!.items);
                  for (final item in items) {
                    await cart.removeItem(item.id);
                  }
                }
              },
              child: Text(
                'Clear',
                style: TextStyle(color: SombaTokens.colorDanger),
              ),
            ),
        ],
      ),
      body: _buildBody(cart),
      bottomNavigationBar: _buildCheckoutBar(cart, tt),
    );
  }

  Widget _buildBody(CartNotifier cart) {
    if (cart.loading && cart.cart == null) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(SombaTokens.colorAccent),
        ),
      );
    }

    if (cart.error != null && cart.cart == null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.wifi_off_rounded, size: 48, color: SombaTokens.colorMuted),
            SizedBox(height: SombaTokens.space3),
            Text(cart.error!, style: const TextStyle(color: SombaTokens.colorMuted)),
            SizedBox(height: SombaTokens.space4),
            ElevatedButton(
              onPressed: () => cart.fetchCart(),
              child: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    final items = cart.cart?.items ?? [];
    if (items.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.shopping_cart_outlined, size: 64, color: SombaTokens.colorMuted),
            SizedBox(height: SombaTokens.space4),
            Text(
              'Your cart is empty',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    color: SombaTokens.colorMuted,
                  ),
            ),
            SizedBox(height: SombaTokens.space2),
            Text(
              'Browse the catalogue to add items',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: SombaTokens.colorMuted,
                  ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () => cart.fetchCart(),
      color: SombaTokens.colorAccent,
      child: ListView.separated(
        padding: const EdgeInsets.all(SombaTokens.space4),
        itemCount: items.length,
        separatorBuilder: (_, __) => SizedBox(height: SombaTokens.space3),
        itemBuilder: (_, i) => _CartItemCard(item: items[i], cart: cart),
      ),
    );
  }

  Widget? _buildCheckoutBar(CartNotifier cart, TextTheme tt) {
    final cartData = cart.cart;
    if (cartData == null || cartData.items.isEmpty) return null;

    return SafeArea(
      child: Container(
        padding: const EdgeInsets.all(SombaTokens.space4),
        decoration: BoxDecoration(
          color: SombaTokens.colorSurface,
          border: Border(top: BorderSide(color: SombaTokens.colorLine)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Summary
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Subtotal', style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted)),
                Text(
                  '\$${cartData.subtotal.toStringAsFixed(2)}',
                  style: tt.bodyMedium?.copyWith(color: SombaTokens.colorInk),
                ),
              ],
            ),
            if (cartData.discount > 0) ...[
              SizedBox(height: SombaTokens.space1),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Discount', style: tt.bodyMedium?.copyWith(color: SombaTokens.colorSuccess)),
                  Text(
                    '-\$${cartData.discount.toStringAsFixed(2)}',
                    style: tt.bodyMedium?.copyWith(color: SombaTokens.colorSuccess),
                  ),
                ],
              ),
            ],
            SizedBox(height: SombaTokens.space2),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Total', style: tt.titleMedium?.copyWith(color: SombaTokens.colorInk)),
                Text(
                  '\$${cartData.total.toStringAsFixed(2)}',
                  style: tt.titleMedium?.copyWith(
                    color: SombaTokens.colorAccent,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            SizedBox(height: SombaTokens.space4),
            ElevatedButton(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(builder: (_) => const CheckoutScreen()),
              ),
              style: ElevatedButton.styleFrom(
                minimumSize: const Size.fromHeight(52),
              ),
              child: const Text('Proceed to Checkout'),
            ),
          ],
        ),
      ),
    );
  }
}

class _CartItemCard extends StatefulWidget {
  final CartItem item;
  final CartNotifier cart;

  const _CartItemCard({required this.item, required this.cart});

  @override
  State<_CartItemCard> createState() => _CartItemCardState();
}

class _CartItemCardState extends State<_CartItemCard> {
  bool _removing = false;

  Future<void> _remove() async {
    setState(() => _removing = true);
    await widget.cart.removeItem(widget.item.id);
    if (mounted) setState(() => _removing = false);
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    final item = widget.item;
    final options = item.optionValues.values.join(' / ');

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(SombaTokens.space4),
        child: Row(
          children: [
            // Product image placeholder
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                color: SombaTokens.colorPrimarySoft,
                borderRadius: BorderRadius.circular(SombaTokens.radiusMd),
              ),
              child: const Icon(Icons.inventory_2_outlined, color: SombaTokens.colorMuted),
            ),
            SizedBox(width: SombaTokens.space3),
            // Info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.title,
                    style: tt.labelLarge?.copyWith(color: SombaTokens.colorInk),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (options.isNotEmpty) ...[
                    SizedBox(height: SombaTokens.space1),
                    Text(
                      options,
                      style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
                    ),
                  ],
                  SizedBox(height: SombaTokens.space2),
                  Row(
                    children: [
                      Text(
                        '\$${item.unitPrice.toStringAsFixed(2)}',
                        style: tt.bodyMedium?.copyWith(color: SombaTokens.colorAccent),
                      ),
                      Text(
                        ' × ${item.qty}',
                        style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted),
                      ),
                      const Spacer(),
                      Text(
                        '\$${item.lineTotal.toStringAsFixed(2)}',
                        style: tt.titleSmall?.copyWith(
                          color: SombaTokens.colorInk,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            SizedBox(width: SombaTokens.space2),
            // Remove
            _removing
                ? const SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : IconButton(
                    onPressed: _remove,
                    icon: const Icon(Icons.delete_outline),
                    color: SombaTokens.colorDanger,
                    iconSize: 22,
                  ),
          ],
        ),
      ),
    );
  }
}
