import 'package:flutter/widgets.dart';
import '../api/api_client.dart';
import '../models/cart.dart';

/// Manages server-side cart state: fetch, add, remove.
class CartNotifier extends ChangeNotifier {
  final ApiClient _api;

  Cart? _cart;
  bool _loading = false;
  String? _error;

  CartNotifier(this._api);

  Cart? get cart => _cart;
  bool get loading => _loading;
  String? get error => _error;
  int get itemCount => _cart?.totalQty ?? 0;

  Future<void> fetchCart() async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      final data = await _api.get('/cart') as Map<String, dynamic>;
      _cart = Cart.fromJson(data);
    } on ApiException catch (e) {
      _error = e.message;
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<bool> addItem(String variantId, int qty) async {
    try {
      await _api.post('/cart', {'variantId': variantId, 'qty': qty});
      await fetchCart();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      notifyListeners();
      return false;
    }
  }

  Future<bool> updateItem(String itemId, int qty) async {
    try {
      await _api.put('/cart/$itemId', {'qty': qty});
      await fetchCart();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      notifyListeners();
      return false;
    }
  }

  Future<bool> removeItem(String itemId) async {
    try {
      await _api.delete('/cart/$itemId');
      await fetchCart();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      notifyListeners();
      return false;
    }
  }

  void clear() {
    _cart = null;
    _error = null;
    notifyListeners();
  }
}

/// InheritedNotifier that makes [CartNotifier] available in the widget tree.
class CartProvider extends InheritedNotifier<CartNotifier> {
  const CartProvider({
    Key? key,
    required CartNotifier cart,
    required Widget child,
  }) : super(key: key, notifier: cart, child: child);

  static CartNotifier of(BuildContext context) {
    final p = context.dependOnInheritedWidgetOfExactType<CartProvider>();
    assert(p != null, 'CartProvider not found in widget tree');
    return p!.notifier!;
  }
}
