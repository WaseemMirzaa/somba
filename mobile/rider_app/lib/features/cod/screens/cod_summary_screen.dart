import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/models/task.dart';

class CodSummaryScreen extends StatefulWidget {
  const CodSummaryScreen({super.key});

  @override
  State<CodSummaryScreen> createState() => _CodSummaryScreenState();
}

class _CodSummaryScreenState extends State<CodSummaryScreen> {
  CodSummary? _summary;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = SessionProvider.of(context).api;
      final data = await api.get('/rider/cod/summary') as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _summary = CodSummary.fromJson(data);
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBgInverse,
        foregroundColor: SombaTokens.colorOnPrimary,
        title: Text(
          'COD Summary',
          style: tt.titleLarge?.copyWith(color: SombaTokens.colorOnPrimary),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _fetch,
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(SombaTokens.space6),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.error_outline,
                            size: 48, color: SombaTokens.colorDanger),
                        const SizedBox(height: SombaTokens.space3),
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: SombaTokens.space4),
                        ElevatedButton(onPressed: _fetch, child: const Text('Retry')),
                      ],
                    ),
                  ),
                )
              : _SummaryBody(summary: _summary!),
    );
  }
}

class _SummaryBody extends StatelessWidget {
  final CodSummary summary;
  const _SummaryBody({required this.summary});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    final hasDeliveries = summary.deliveries.isNotEmpty;

    return RefreshIndicator(
      onRefresh: () async {
        // Propagated by parent; stub here
      },
      child: ListView(
        padding: const EdgeInsets.all(SombaTokens.space4),
        children: [
          // Date banner
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: SombaTokens.space4,
              vertical: SombaTokens.space2,
            ),
            decoration: BoxDecoration(
              color: SombaTokens.colorPrimary,
              borderRadius: BorderRadius.circular(SombaTokens.radiusMd),
            ),
            child: Row(
              children: [
                const Icon(Icons.calendar_today,
                    color: SombaTokens.colorOnPrimary, size: 18),
                const SizedBox(width: SombaTokens.space2),
                Text(
                  'Shift: ${summary.shiftDate}',
                  style: tt.labelLarge?.copyWith(color: SombaTokens.colorOnPrimary),
                ),
              ],
            ),
          ),
          const SizedBox(height: SombaTokens.space4),

          // Total card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(SombaTokens.space5),
              child: Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: const BoxDecoration(
                      color: SombaTokens.colorAccentSoft,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.attach_money,
                        color: SombaTokens.colorAccent, size: 28),
                  ),
                  const SizedBox(width: SombaTokens.space4),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Total to Remit',
                        style: tt.labelMedium?.copyWith(color: SombaTokens.colorMuted),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '\$${summary.amountExpected.toStringAsFixed(2)}',
                        style: tt.headlineMedium?.copyWith(
                          color: SombaTokens.colorAccent,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: SombaTokens.space3,
                      vertical: SombaTokens.space1,
                    ),
                    decoration: BoxDecoration(
                      color: SombaTokens.colorInfoSoft,
                      borderRadius: BorderRadius.circular(SombaTokens.radiusPill),
                    ),
                    child: Text(
                      '${summary.deliveries.length} delivery${summary.deliveries.length == 1 ? '' : 'ies'}',
                      style: tt.labelSmall?.copyWith(color: SombaTokens.colorInfo),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: SombaTokens.space4),

          Text(
            'Deliveries',
            style: tt.titleMedium?.copyWith(color: SombaTokens.colorInk),
          ),
          const SizedBox(height: SombaTokens.space3),

          if (!hasDeliveries)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(SombaTokens.space6),
                child: Column(
                  children: [
                    const Icon(Icons.inbox_outlined,
                        size: 48, color: SombaTokens.colorMuted),
                    const SizedBox(height: SombaTokens.space3),
                    Text(
                      'No COD deliveries for this shift',
                      style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted),
                    ),
                  ],
                ),
              ),
            )
          else
            ...summary.deliveries.map((d) => _DeliveryRow(delivery: d)),
        ],
      ),
    );
  }
}

class _DeliveryRow extends StatelessWidget {
  final CodDelivery delivery;
  const _DeliveryRow({required this.delivery});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    final collected = delivery.amountCollected;
    final variance =
        collected != null ? (collected - delivery.amountExpected) : null;
    final hasVariance = variance != null && variance.abs() > 0.001;

    return Card(
      margin: const EdgeInsets.only(bottom: SombaTokens.space3),
      child: Padding(
        padding: const EdgeInsets.all(SombaTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Task ${delivery.taskId.length > 12 ? delivery.taskId.substring(0, 12) : delivery.taskId}…',
                    style: tt.labelMedium?.copyWith(color: SombaTokens.colorInk),
                  ),
                ),
                Text(
                  '\$${delivery.amountExpected.toStringAsFixed(2)}',
                  style: tt.titleMedium?.copyWith(
                    color: SombaTokens.colorAccent,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            if (collected != null) ...[
              const SizedBox(height: SombaTokens.space2),
              Row(
                children: [
                  Text(
                    'Collected: \$${collected.toStringAsFixed(2)}',
                    style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
                  ),
                  if (hasVariance) ...[
                    const SizedBox(width: SombaTokens.space3),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: SombaTokens.space2,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: variance! < 0
                            ? SombaTokens.colorDangerSoft
                            : SombaTokens.colorSuccessSoft,
                        borderRadius: BorderRadius.circular(SombaTokens.radiusSm),
                      ),
                      child: Text(
                        '${variance < 0 ? '-' : '+'}\$${variance.abs().toStringAsFixed(2)}',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                          color: variance < 0
                              ? SombaTokens.colorDanger
                              : SombaTokens.colorSuccess,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
