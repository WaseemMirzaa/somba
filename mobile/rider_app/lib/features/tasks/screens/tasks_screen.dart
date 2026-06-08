import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/models/task.dart';
import '../../pod/screens/pod_screen.dart';

class TasksScreen extends StatefulWidget {
  const TasksScreen({super.key});

  @override
  State<TasksScreen> createState() => _TasksScreenState();
}

class _TasksScreenState extends State<TasksScreen> {
  List<RiderTask> _tasks = [];
  bool _loading = true;
  String? _error;
  String? _activeFilter; // null = all

  static const _filters = <String?>[null, 'pending', 'accepted', 'out_for_delivery'];
  static const _filterLabels = ['All', 'Pending', 'Accepted', 'Out for delivery'];

  @override
  void initState() {
    super.initState();
    _fetchTasks();
  }

  Future<void> _fetchTasks() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = SessionProvider.of(context).api;
      final endpoint =
          _activeFilter != null ? '/rider/tasks?status=$_activeFilter' : '/rider/tasks';
      final data = await api.get(endpoint) as List<dynamic>;
      if (!mounted) return;
      setState(() {
        _tasks = data
            .map((e) => RiderTask.fromJson(e as Map<String, dynamic>))
            .toList();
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

  Future<void> _acceptTask(RiderTask task) async {
    try {
      final api = SessionProvider.of(context).api;
      final data =
          await api.post('/rider/tasks/${task.id}/accept', {}) as Map<String, dynamic>;
      if (!mounted) return;
      _replaceTask(RiderTask.fromJson(data));
    } on ApiException catch (e) {
      if (mounted) _showError(e.message);
    }
  }

  Future<void> _updateStatus(RiderTask task, String event) async {
    try {
      final api = SessionProvider.of(context).api;
      final data = await api.post(
        '/rider/tasks/${task.id}/status',
        {'event': event},
      ) as Map<String, dynamic>;
      if (!mounted) return;
      _replaceTask(RiderTask.fromJson(data));
    } on ApiException catch (e) {
      if (mounted) _showError(e.message);
    }
  }

  Future<void> _showFailDialog(RiderTask task) async {
    final reasonCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Mark as Failed'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('Please provide a reason for the delivery failure.'),
            const SizedBox(height: SombaTokens.space4),
            TextField(
              controller: reasonCtrl,
              decoration: const InputDecoration(
                labelText: 'Reason',
                hintText: 'e.g. Customer not home',
              ),
              maxLines: 2,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: SombaTokens.colorDanger),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    reasonCtrl.dispose();

    if (confirmed != true || !mounted) return;
    final reason = reasonCtrl.text.trim();
    if (reason.isEmpty) return;

    try {
      final api = SessionProvider.of(context).api;
      final data = await api.post(
        '/rider/tasks/${task.id}/fail',
        {'reason': reason},
      ) as Map<String, dynamic>;
      if (!mounted) return;
      _replaceTask(RiderTask.fromJson(data));
    } on ApiException catch (e) {
      if (mounted) _showError(e.message);
    }
  }

  void _replaceTask(RiderTask updated) {
    setState(() {
      final idx = _tasks.indexWhere((t) => t.id == updated.id);
      if (idx >= 0) {
        _tasks = List.of(_tasks)..[idx] = updated;
      }
    });
  }

  void _showError(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: SombaTokens.colorDanger,
      ),
    );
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
          'My Tasks',
          style: tt.titleLarge?.copyWith(color: SombaTokens.colorOnPrimary),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _fetchTasks,
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: Column(
        children: [
          // Filter chips
          _FilterBar(
            filters: _filters,
            labels: _filterLabels,
            selected: _activeFilter,
            onSelect: (f) {
              setState(() => _activeFilter = f);
              _fetchTasks();
            },
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? _ErrorView(message: _error!, onRetry: _fetchTasks)
                    : _tasks.isEmpty
                        ? _EmptyView(filter: _activeFilter)
                        : RefreshIndicator(
                            onRefresh: _fetchTasks,
                            child: ListView.separated(
                              padding: const EdgeInsets.all(SombaTokens.space4),
                              itemCount: _tasks.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: SombaTokens.space3),
                              itemBuilder: (ctx, i) => _TaskCard(
                                task: _tasks[i],
                                onAccept: () => _acceptTask(_tasks[i]),
                                onStatusUpdate: (event) =>
                                    _updateStatus(_tasks[i], event),
                                onPod: () async {
                                  final updated = await Navigator.of(context).push(
                                    MaterialPageRoute<RiderTask>(
                                      builder: (_) =>
                                          PodScreen(task: _tasks[i]),
                                    ),
                                  );
                                  if (updated != null) _replaceTask(updated);
                                },
                                onFail: () => _showFailDialog(_tasks[i]),
                              ),
                            ),
                          ),
          ),
        ],
      ),
    );
  }
}

// ── Sub-widgets ─────────────────────────────────────────────────────────────

class _FilterBar extends StatelessWidget {
  final List<String?> filters;
  final List<String> labels;
  final String? selected;
  final ValueChanged<String?> onSelect;

  const _FilterBar({
    required this.filters,
    required this.labels,
    required this.selected,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      color: SombaTokens.colorSurface,
      padding: const EdgeInsets.symmetric(
        horizontal: SombaTokens.space4,
        vertical: SombaTokens.space2,
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: List.generate(filters.length, (i) {
            final isSelected = selected == filters[i];
            return Padding(
              padding: const EdgeInsets.only(right: SombaTokens.space2),
              child: FilterChip(
                label: Text(labels[i]),
                selected: isSelected,
                onSelected: (_) => onSelect(filters[i]),
                selectedColor: SombaTokens.colorPrimarySoft,
                checkmarkColor: SombaTokens.colorPrimary,
                labelStyle: TextStyle(
                  color: isSelected
                      ? SombaTokens.colorPrimary
                      : SombaTokens.colorInk2,
                  fontWeight:
                      isSelected ? FontWeight.w600 : FontWeight.w400,
                ),
              ),
            );
          }),
        ),
      ),
    );
  }
}

class _TaskCard extends StatelessWidget {
  final RiderTask task;
  final VoidCallback onAccept;
  final ValueChanged<String> onStatusUpdate;
  final VoidCallback onPod;
  final VoidCallback onFail;

  const _TaskCard({
    required this.task,
    required this.onAccept,
    required this.onStatusUpdate,
    required this.onPod,
    required this.onFail,
  });

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(SombaTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header row
            Row(
              children: [
                _TypeBadge(type: task.type),
                const SizedBox(width: SombaTokens.space2),
                if (task.sequenceNo != null) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: SombaTokens.space2,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: SombaTokens.colorNeutralSoft,
                      borderRadius: BorderRadius.circular(SombaTokens.radiusSm),
                    ),
                    child: Text(
                      '#${task.sequenceNo}',
                      style: tt.labelSmall?.copyWith(color: SombaTokens.colorMuted),
                    ),
                  ),
                  const SizedBox(width: SombaTokens.space2),
                ],
                const Spacer(),
                _StatusChip(status: task.status),
              ],
            ),
            const SizedBox(height: SombaTokens.space3),
            // Task ID (truncated)
            Text(
              'Task ${task.id.length > 12 ? task.id.substring(0, 12) : task.id}…',
              style: tt.labelMedium?.copyWith(color: SombaTokens.colorMuted),
            ),
            if (task.orderItemId != null) ...[
              const SizedBox(height: SombaTokens.space1),
              Text(
                'Order item: ${task.orderItemId!.length > 12 ? task.orderItemId!.substring(0, 12) : task.orderItemId}…',
                style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
              ),
            ],
            if (task.isFailed && task.failReason != null) ...[
              const SizedBox(height: SombaTokens.space2),
              Container(
                padding: const EdgeInsets.all(SombaTokens.space2),
                decoration: BoxDecoration(
                  color: SombaTokens.colorDangerSoft,
                  borderRadius: BorderRadius.circular(SombaTokens.radiusSm),
                ),
                child: Text(
                  'Reason: ${task.failReason}',
                  style: tt.bodySmall?.copyWith(color: SombaTokens.colorDanger),
                ),
              ),
            ],
            if (!task.isTerminal) ...[
              const SizedBox(height: SombaTokens.space4),
              const Divider(height: 1, color: SombaTokens.colorLine),
              const SizedBox(height: SombaTokens.space3),
              _ActionRow(
                task: task,
                onAccept: onAccept,
                onStatusUpdate: onStatusUpdate,
                onPod: onPod,
                onFail: onFail,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _ActionRow extends StatelessWidget {
  final RiderTask task;
  final VoidCallback onAccept;
  final ValueChanged<String> onStatusUpdate;
  final VoidCallback onPod;
  final VoidCallback onFail;

  const _ActionRow({
    required this.task,
    required this.onAccept,
    required this.onStatusUpdate,
    required this.onPod,
    required this.onFail,
  });

  @override
  Widget build(BuildContext context) {
    if (task.isPending) {
      return _btn('Accept Task', Icons.check_circle_outline, onAccept);
    }
    if (task.isAccepted && task.isPickup) {
      return _btn('Mark Collected', Icons.local_shipping_outlined,
          () => onStatusUpdate('collected'));
    }
    if (task.isCollected) {
      return _btn('Arrived at Warehouse', Icons.warehouse_outlined,
          () => onStatusUpdate('at_warehouse'));
    }
    if (task.isAtWarehouse && task.isDelivery) {
      return _btn('Out for Delivery', Icons.directions_bike_outlined,
          () => onStatusUpdate('out_for_delivery'));
    }
    if (task.isOutForDelivery) {
      return Row(
        children: [
          Expanded(
            child: _btn('Capture POD', Icons.verified_outlined, onPod),
          ),
          const SizedBox(width: SombaTokens.space3),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: SombaTokens.colorDanger,
              side: const BorderSide(color: SombaTokens.colorDanger),
              minimumSize: const Size(0, 44),
            ),
            icon: const Icon(Icons.close, size: 18),
            label: const Text('Fail'),
            onPressed: onFail,
          ),
        ],
      );
    }
    // No action for accepted-delivery (waiting for pickup → dispatch)
    return const SizedBox.shrink();
  }

  Widget _btn(String label, IconData icon, VoidCallback onTap) {
    return ElevatedButton.icon(
      style: ElevatedButton.styleFrom(
        minimumSize: const Size(double.infinity, 44),
      ),
      icon: Icon(icon, size: 18),
      label: Text(label),
      onPressed: onTap,
    );
  }
}

class _TypeBadge extends StatelessWidget {
  final String type;
  const _TypeBadge({required this.type});

  @override
  Widget build(BuildContext context) {
    final isPickup = type == 'pickup';
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: SombaTokens.space2,
        vertical: 2,
      ),
      decoration: BoxDecoration(
        color: isPickup ? SombaTokens.colorPrimarySoft : SombaTokens.colorAccentSoft,
        borderRadius: BorderRadius.circular(SombaTokens.radiusSm),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            isPickup ? Icons.store_outlined : Icons.home_outlined,
            size: 12,
            color: isPickup ? SombaTokens.colorPrimary : SombaTokens.colorAccent,
          ),
          const SizedBox(width: 4),
          Text(
            isPickup ? 'Pickup' : 'Delivery',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: isPickup ? SombaTokens.colorPrimary : SombaTokens.colorAccent,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  final String status;
  const _StatusChip({required this.status});

  static const _map = {
    'pending': (SombaTokens.colorWarningSoft, SombaTokens.colorWarning, 'Pending'),
    'accepted': (SombaTokens.colorInfoSoft, SombaTokens.colorInfo, 'Accepted'),
    'collected': (SombaTokens.colorPrimarySoft, SombaTokens.colorPrimary, 'Collected'),
    'at_warehouse': (
      SombaTokens.colorPrimarySoft,
      SombaTokens.colorPrimary,
      'At Warehouse'
    ),
    'out_for_delivery': (
      SombaTokens.colorAccentSoft,
      SombaTokens.colorAccent,
      'Out for Delivery'
    ),
    'delivered': (
      SombaTokens.colorSuccessSoft,
      SombaTokens.colorSuccess,
      'Delivered'
    ),
    'failed': (SombaTokens.colorDangerSoft, SombaTokens.colorDanger, 'Failed'),
  };

  @override
  Widget build(BuildContext context) {
    final (bg, fg, label) = _map[status] ??
        (SombaTokens.colorNeutralSoft, SombaTokens.colorNeutral, status);
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: SombaTokens.space2,
        vertical: 2,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(SombaTokens.radiusPill),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: fg,
        ),
      ),
    );
  }
}

class _ErrorView extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;
  const _ErrorView({required this.message, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(SombaTokens.space6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: SombaTokens.colorDanger),
            const SizedBox(height: SombaTokens.space3),
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: SombaTokens.space4),
            ElevatedButton(onPressed: onRetry, child: const Text('Retry')),
          ],
        ),
      ),
    );
  }
}

class _EmptyView extends StatelessWidget {
  final String? filter;
  const _EmptyView({this.filter});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(SombaTokens.space6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.inbox_outlined,
              size: 56,
              color: SombaTokens.colorMuted,
            ),
            const SizedBox(height: SombaTokens.space3),
            Text(
              filter != null ? 'No $filter tasks' : 'No tasks assigned',
              style: Theme.of(context)
                  .textTheme
                  .bodyLarge
                  ?.copyWith(color: SombaTokens.colorMuted),
            ),
          ],
        ),
      ),
    );
  }
}
