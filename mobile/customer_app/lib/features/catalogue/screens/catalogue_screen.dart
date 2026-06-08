import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/models/product.dart';
import '../../../core/stores/session_store.dart';
import 'product_detail_screen.dart';

class CatalogueScreen extends StatefulWidget {
  const CatalogueScreen({super.key});

  @override
  State<CatalogueScreen> createState() => _CatalogueScreenState();
}

class _CatalogueScreenState extends State<CatalogueScreen> {
  List<ProductListItem> _products = [];
  bool _loading = true;
  String? _error;
  final _searchCtrl = TextEditingController();
  String _query = '';

  @override
  void initState() {
    super.initState();
    _fetchProducts();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _fetchProducts({String? q}) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = SessionProvider.of(context).api;
    try {
      final params = <String, String>{'limit': '40'};
      if (q != null && q.isNotEmpty) params['q'] = q;
      final uri = '/products?${params.entries.map((e) => '${e.key}=${Uri.encodeComponent(e.value)}').join('&')}';
      final data = await api.get(uri);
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
        _products = items
            .whereType<Map<String, dynamic>>()
            .map(ProductListItem.fromJson)
            .toList();
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _onSearch(String q) {
    _query = q;
    _fetchProducts(q: q.trim().isEmpty ? null : q.trim());
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorPrimary,
        foregroundColor: SombaTokens.colorOnPrimary,
        title: Text(
          'Somba&Teka',
          style: tt.titleLarge?.copyWith(color: SombaTokens.colorOnPrimary),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(60),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              SombaTokens.space4,
              0,
              SombaTokens.space4,
              SombaTokens.space3,
            ),
            child: TextField(
              controller: _searchCtrl,
              onSubmitted: _onSearch,
              textInputAction: TextInputAction.search,
              style: const TextStyle(color: SombaTokens.colorInk),
              decoration: InputDecoration(
                hintText: 'Search products…',
                hintStyle: const TextStyle(color: SombaTokens.colorMuted),
                filled: true,
                fillColor: SombaTokens.colorSurface,
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: SombaTokens.space4,
                  vertical: SombaTokens.space2,
                ),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(SombaTokens.radiusPill),
                  borderSide: BorderSide.none,
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(SombaTokens.radiusPill),
                  borderSide: BorderSide.none,
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(SombaTokens.radiusPill),
                  borderSide: const BorderSide(color: SombaTokens.colorAccent, width: 2),
                ),
                prefixIcon: const Icon(Icons.search, color: SombaTokens.colorMuted),
                suffixIcon: _query.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close, color: SombaTokens.colorMuted),
                        onPressed: () {
                          _searchCtrl.clear();
                          _onSearch('');
                        },
                      )
                    : null,
              ),
            ),
          ),
        ),
      ),
      body: _buildBody(),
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
            const Icon(Icons.wifi_off_rounded, size: 48, color: SombaTokens.colorMuted),
            SizedBox(height: SombaTokens.space3),
            Text(_error!, style: const TextStyle(color: SombaTokens.colorMuted)),
            SizedBox(height: SombaTokens.space4),
            ElevatedButton(onPressed: _fetchProducts, child: const Text('Retry')),
          ],
        ),
      );
    }
    if (_products.isEmpty) {
      return const Center(
        child: Text('No products found', style: TextStyle(color: SombaTokens.colorMuted)),
      );
    }
    return RefreshIndicator(
      onRefresh: () => _fetchProducts(q: _query.isNotEmpty ? _query : null),
      color: SombaTokens.colorAccent,
      child: GridView.builder(
        padding: const EdgeInsets.all(SombaTokens.space4),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          childAspectRatio: 0.72,
          crossAxisSpacing: SombaTokens.space3,
          mainAxisSpacing: SombaTokens.space3,
        ),
        itemCount: _products.length,
        itemBuilder: (_, i) => _ProductCard(product: _products[i]),
      ),
    );
  }
}

class _ProductCard extends StatelessWidget {
  final ProductListItem product;

  const _ProductCard({required this.product});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    final hasDiscount = product.compareAtPrice != null &&
        product.compareAtPrice! > product.basePrice;

    return GestureDetector(
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ProductDetailScreen(productId: product.id),
        ),
      ),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Product image
            AspectRatio(
              aspectRatio: 1,
              child: product.image != null
                  ? Image.network(
                      product.image!,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => _Placeholder(),
                    )
                  : _Placeholder(),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(SombaTokens.space3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      product.title,
                      style: tt.labelLarge?.copyWith(color: SombaTokens.colorInk),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const Spacer(),
                    if (hasDiscount)
                      Text(
                        '\$${product.compareAtPrice!.toStringAsFixed(2)}',
                        style: tt.bodySmall?.copyWith(
                          color: SombaTokens.colorMuted,
                          decoration: TextDecoration.lineThrough,
                        ),
                      ),
                    Text(
                      '\$${product.basePrice.toStringAsFixed(2)}',
                      style: tt.titleMedium?.copyWith(
                        color: SombaTokens.colorAccent,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (!product.inStock)
                      Container(
                        margin: const EdgeInsets.only(top: SombaTokens.space1),
                        padding: const EdgeInsets.symmetric(
                          horizontal: SombaTokens.space2,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: SombaTokens.colorDangerSoft,
                          borderRadius: BorderRadius.circular(SombaTokens.radiusSm),
                        ),
                        child: Text(
                          'Out of stock',
                          style: tt.labelSmall?.copyWith(color: SombaTokens.colorDanger),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Placeholder extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      color: SombaTokens.colorPrimarySoft,
      child: const Center(
        child: Icon(Icons.image_outlined, size: 40, color: SombaTokens.colorMuted),
      ),
    );
  }
}
