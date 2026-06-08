import 'package:flutter/material.dart';
import '../core/theme/tokens.dart';
import '../core/stores/cart_store.dart';
import '../features/catalogue/screens/catalogue_screen.dart';
import '../features/cart/screens/cart_screen.dart';
import '../features/orders/screens/orders_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  static const _screens = [
    CatalogueScreen(),
    CartScreen(),
    OrdersScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    final cart = CartProvider.of(context);
    final itemCount = cart.itemCount;

    return Scaffold(
      body: IndexedStack(
        index: _index,
        children: _screens,
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        backgroundColor: SombaTokens.colorSurface,
        indicatorColor: SombaTokens.colorPrimarySoft,
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.storefront_outlined),
            selectedIcon: Icon(Icons.storefront, color: SombaTokens.colorPrimary),
            label: 'Shop',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: itemCount > 0,
              label: Text('$itemCount'),
              backgroundColor: SombaTokens.colorAccent,
              child: const Icon(Icons.shopping_cart_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: itemCount > 0,
              label: Text('$itemCount'),
              backgroundColor: SombaTokens.colorAccent,
              child: const Icon(Icons.shopping_cart, color: SombaTokens.colorPrimary),
            ),
            label: 'Cart',
          ),
          const NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            selectedIcon: Icon(Icons.receipt_long, color: SombaTokens.colorPrimary),
            label: 'Orders',
          ),
        ],
      ),
    );
  }
}
