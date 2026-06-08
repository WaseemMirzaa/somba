import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/models/product.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/stores/cart_store.dart';
import '../../auth/screens/login_screen.dart';

class ProductDetailScreen extends StatefulWidget {
  final String productId;

  const ProductDetailScreen({super.key, required this.productId});

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  ProductDetail? _product;
  bool _loading = true;
  String? _error;
  int _selectedVariantIndex = 0;
  bool _addingToCart = false;

  @override
  void initState() {
    super.initState();
    _fetchDetail();
  }

  Future<void> _fetchDetail() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = SessionProvider.of(context).api;
    try {
      final data = await api.get('/products/${widget.productId}') as Map<String, dynamic>;
      if (!mounted) return;
      setState(() => _product = ProductDetail.fromJson(data));
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addToCart() async {
    final session = SessionProvider.of(context);
    if (!session.isAuthenticated) {
      Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
      );
      return;
    }

    final product = _product;
    if (product == null) return;

    final variant = product.variants.isNotEmpty
        ? product.variants[_selectedVariantIndex]
        : null;

    if (variant == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No variant available for this product'),
          backgroundColor: SombaTokens.colorDanger,
        ),
      );
      return;
    }

    if (variant.stockQty <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('This variant is out of stock'),
          backgroundColor: SombaTokens.colorWarning,
        ),
      );
      return;
    }

    setState(() => _addingToCart = true);
    final cart = CartProvider.of(context);
    final ok = await cart.addItem(variant.id, 1);
    if (!mounted) return;
    setState(() => _addingToCart = false);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(ok ? 'Added to cart!' : (cart.error ?? 'Failed to add to cart')),
        backgroundColor: ok ? SombaTokens.colorSuccess : SombaTokens.colorDanger,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBg,
        elevation: 0,
        foregroundColor: SombaTokens.colorInk,
      ),
      body: _buildBody(),
      bottomNavigationBar: _product != null ? _buildAddToCart() : null,
    );
  }

  Widget _buildBody() {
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
            const Icon(Icons.error_outline, size: 48, color: SombaTokens.colorMuted),
            SizedBox(height: SombaTokens.space3),
            Text(_error!, style: const TextStyle(color: SombaTokens.colorMuted)),
            SizedBox(height: SombaTokens.space4),
            ElevatedButton(onPressed: _fetchDetail, child: const Text('Retry')),
          ],
        ),
      );
    }
    final product = _product!;
    final tt = Theme.of(context).textTheme;

    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Images
          if (product.images.isNotEmpty)
            SizedBox(
              height: 300,
              child: PageView.builder(
                itemCount: product.images.length,
                itemBuilder: (_, i) => Image.network(
                  product.images[i],
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => Container(
                    color: SombaTokens.colorPrimarySoft,
                    child: const Center(
                      child: Icon(Icons.image_outlined, size: 64, color: SombaTokens.colorMuted),
                    ),
                  ),
                ),
              ),
            )
          else
            Container(
              height: 240,
              color: SombaTokens.colorPrimarySoft,
              child: const Center(
                child: Icon(Icons.image_outlined, size: 64, color: SombaTokens.colorMuted),
              ),
            ),

          Padding(
            padding: const EdgeInsets.all(SombaTokens.space5),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Title
                Text(
                  product.title,
                  style: tt.headlineSmall?.copyWith(
                    color: SombaTokens.colorInk,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                SizedBox(height: SombaTokens.space2),

                // Seller
                Text(
                  'by ${product.sellerName}',
                  style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted),
                ),
                SizedBox(height: SombaTokens.space4),

                // Price
                Row(
                  children: [
                    Text(
                      '\$${product.basePrice.toStringAsFixed(2)}',
                      style: tt.headlineMedium?.copyWith(
                        color: SombaTokens.colorAccent,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (product.compareAtPrice != null &&
                        product.compareAtPrice! > product.basePrice) ...[
                      SizedBox(width: SombaTokens.space3),
                      Text(
                        '\$${product.compareAtPrice!.toStringAsFixed(2)}',
                        style: tt.bodyLarge?.copyWith(
                          color: SombaTokens.colorMuted,
                          decoration: TextDecoration.lineThrough,
                        ),
                      ),
                    ],
                  ],
                ),

                // Variants
                if (product.variants.length > 1) ...[
                  SizedBox(height: SombaTokens.space4),
                  Text('Options', style: tt.titleSmall?.copyWith(color: SombaTokens.colorInk2)),
                  SizedBox(height: SombaTokens.space2),
                  Wrap(
                    spacing: SombaTokens.space2,
                    runSpacing: SombaTokens.space2,
                    children: List.generate(product.variants.length, (i) {
                      final v = product.variants[i];
                      final label = v.optionValues.values.join(' / ');
                      final selected = i == _selectedVariantIndex;
                      return GestureDetector(
                        onTap: () => setState(() => _selectedVariantIndex = i),
                        child: AnimatedContainer(
                          duration: SombaTokens.motionFast,
                          padding: const EdgeInsets.symmetric(
                            horizontal: SombaTokens.space3,
                            vertical: SombaTokens.space2,
                          ),
                          decoration: BoxDecoration(
                            color: selected
                                ? SombaTokens.colorPrimary
                                : SombaTokens.colorNeutralSoft,
                            borderRadius: BorderRadius.circular(SombaTokens.radiusMd),
                            border: Border.all(
                              color: selected
                                  ? SombaTokens.colorPrimary
                                  : SombaTokens.colorLine,
                            ),
                          ),
                          child: Text(
                            label.isEmpty ? 'Option ${i + 1}' : label,
                            style: tt.labelMedium?.copyWith(
                              color: selected
                                  ? SombaTokens.colorOnPrimary
                                  : SombaTokens.colorInk2,
                            ),
                          ),
                        ),
                      );
                    }),
                  ),
                ],

                // Description
                if (product.description.isNotEmpty) ...[
                  SizedBox(height: SombaTokens.space6),
                  Divider(color: SombaTokens.colorLine),
                  SizedBox(height: SombaTokens.space4),
                  Text('Description', style: tt.titleSmall?.copyWith(color: SombaTokens.colorInk2)),
                  SizedBox(height: SombaTokens.space2),
                  Text(
                    product.description,
                    style: tt.bodyMedium?.copyWith(
                      color: SombaTokens.colorInk2,
                      height: 1.6,
                    ),
                  ),
                ],

                // Tags
                if (product.tags.isNotEmpty) ...[
                  SizedBox(height: SombaTokens.space4),
                  Wrap(
                    spacing: SombaTokens.space2,
                    children: product.tags.map((tag) => Chip(
                          label: Text(tag, style: tt.labelSmall),
                          backgroundColor: SombaTokens.colorNeutralSoft,
                          side: BorderSide.none,
                          padding: EdgeInsets.zero,
                        )).toList(),
                  ),
                ],
                SizedBox(height: SombaTokens.space16),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAddToCart() {
    final product = _product!;
    final variant = product.variants.isNotEmpty
        ? product.variants[_selectedVariantIndex]
        : null;
    final outOfStock = variant == null || variant.stockQty <= 0;

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(SombaTokens.space4),
        child: ElevatedButton(
          onPressed: (outOfStock || _addingToCart) ? null : _addToCart,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size.fromHeight(52),
          ),
          child: _addingToCart
              ? const SizedBox(
                  height: 22,
                  width: 22,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    valueColor: AlwaysStoppedAnimation<Color>(SombaTokens.colorOnAccent),
                  ),
                )
              : Text(outOfStock ? 'Out of Stock' : 'Add to Cart'),
        ),
      ),
    );
  }
}
