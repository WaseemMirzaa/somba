import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/stores/cart_store.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _formKey = GlobalKey<FormState>();
  final _addressCtrl = TextEditingController();
  String _payment = 'cod';
  bool _loading = false;

  static const _paymentOptions = [
    ('cod', 'Cash on Delivery', Icons.payments_outlined),
    ('airtel', 'Airtel Money', Icons.phone_android_outlined),
    ('stripe', 'Card / Stripe', Icons.credit_card_outlined),
  ];

  @override
  void dispose() {
    _addressCtrl.dispose();
    super.dispose();
  }

  Future<void> _placeOrder() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _loading = true);

    final api = SessionProvider.of(context).api;
    final cart = CartProvider.of(context);

    try {
      // In a real flow we'd have a saved addressId; for this stub we send
      // a placeholder ID so the API receives a valid-shaped request.
      await api.post('/checkout', {
        'addressId': 'addr_stub_${DateTime.now().millisecondsSinceEpoch}',
        'paymentProvider': _payment,
        'note': _addressCtrl.text.trim().isNotEmpty ? _addressCtrl.text.trim() : null,
      });

      if (!mounted) return;

      cart.clear();

      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (_) => AlertDialog(
          title: const Text('Order Placed!'),
          content: const Text(
            'Your order has been placed successfully.\nYou can track it in the Orders tab.',
          ),
          actions: [
            ElevatedButton(
              onPressed: () {
                Navigator.of(context).pop(); // close dialog
                Navigator.of(context).pop(); // back to HomeShell
              },
              child: const Text('View Orders'),
            ),
          ],
        ),
      );
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.message),
            backgroundColor: SombaTokens.colorDanger,
          ),
        );
      }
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
        foregroundColor: SombaTokens.colorInk,
        title: Text('Checkout', style: tt.titleLarge),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(SombaTokens.space5),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Delivery address card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(SombaTokens.space5),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Delivery Address',
                        style: tt.titleMedium?.copyWith(color: SombaTokens.colorInk),
                      ),
                      SizedBox(height: SombaTokens.space3),
                      TextFormField(
                        controller: _addressCtrl,
                        maxLines: 3,
                        decoration: const InputDecoration(
                          hintText: 'Street, neighbourhood, city…',
                          prefixIcon: Icon(Icons.location_on_outlined),
                          alignLabelWithHint: true,
                        ),
                        validator: (v) => (v == null || v.trim().isEmpty)
                            ? 'Delivery address is required'
                            : null,
                      ),
                    ],
                  ),
                ),
              ),
              SizedBox(height: SombaTokens.space4),

              // Payment method card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(SombaTokens.space5),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Payment Method',
                        style: tt.titleMedium?.copyWith(color: SombaTokens.colorInk),
                      ),
                      SizedBox(height: SombaTokens.space2),
                      ..._paymentOptions.map(
                        (opt) => RadioListTile<String>(
                          value: opt.$1,
                          groupValue: _payment,
                          onChanged: (v) => setState(() => _payment = v!),
                          title: Text(opt.$2, style: tt.bodyMedium),
                          secondary: Icon(opt.$3, color: SombaTokens.colorPrimary),
                          activeColor: SombaTokens.colorAccent,
                          contentPadding: EdgeInsets.zero,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              SizedBox(height: SombaTokens.space8),

              ElevatedButton(
                onPressed: _loading ? null : _placeOrder,
                style: ElevatedButton.styleFrom(
                  minimumSize: const Size.fromHeight(52),
                ),
                child: _loading
                    ? const SizedBox(
                        height: 22,
                        width: 22,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation<Color>(SombaTokens.colorOnAccent),
                        ),
                      )
                    : const Text('Place Order'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
