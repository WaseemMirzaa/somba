import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/models/task.dart';

class PodScreen extends StatefulWidget {
  final RiderTask task;
  const PodScreen({super.key, required this.task});

  @override
  State<PodScreen> createState() => _PodScreenState();
}

class _PodScreenState extends State<PodScreen> {
  // Proof method
  String _method = 'otp'; // 'otp' | 'photo' | 'signature'

  // OTP
  final _otpCtrl = TextEditingController();

  // Photo / signature stub — store a placeholder string
  String? _stubProofValue;

  // Common fields
  final _recipientCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  final _codCtrl = TextEditingController();

  bool _loading = false;

  @override
  void dispose() {
    _otpCtrl.dispose();
    _recipientCtrl.dispose();
    _notesCtrl.dispose();
    _codCtrl.dispose();
    super.dispose();
  }

  String? get _proofValue {
    switch (_method) {
      case 'otp':
        return _otpCtrl.text.trim().isEmpty ? null : _otpCtrl.text.trim();
      case 'photo':
      case 'signature':
        return _stubProofValue;
    }
    return null;
  }

  bool get _isValid {
    if (_method == 'otp') return RegExp(r'^\d{4}$').hasMatch(_otpCtrl.text.trim());
    return _stubProofValue != null && _stubProofValue!.isNotEmpty;
  }

  Future<void> _submit() async {
    if (!_isValid) {
      _showError(_method == 'otp'
          ? 'Enter a 4-digit OTP'
          : 'Please capture ${_method == "photo" ? "a photo" : "a signature"} first');
      return;
    }

    setState(() => _loading = true);

    final api = SessionProvider.of(context).api;
    final body = <String, dynamic>{
      'method': _method,
      'value': _proofValue!,
      if (_recipientCtrl.text.trim().isNotEmpty)
        'recipient': _recipientCtrl.text.trim(),
      if (_notesCtrl.text.trim().isNotEmpty) 'notes': _notesCtrl.text.trim(),
      if (widget.task.isDelivery && _codCtrl.text.trim().isNotEmpty)
        'codAmountCollected':
            double.tryParse(_codCtrl.text.trim()),
    };

    try {
      final data =
          await api.post('/rider/tasks/${widget.task.id}/pod', body)
              as Map<String, dynamic>;
      if (!mounted) return;
      Navigator.of(context).pop(RiderTask.fromJson(data));
    } on ApiException catch (e) {
      if (mounted) _showError(_friendlyError(e.message));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _friendlyError(String code) {
    switch (code) {
      case 'FULFILMENT.INVALID_POD':
        return 'Invalid OTP. Please enter the correct 4-digit code.';
      case 'FULFILMENT.TASK_NOT_YOURS':
        return 'This task is not assigned to you.';
      default:
        return code;
    }
  }

  void _showError(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: SombaTokens.colorDanger,
      ),
    );
  }

  Future<void> _simulateCapture(String type) async {
    // Stub: simulate a capture with a placeholder value
    await Future<void>.delayed(const Duration(milliseconds: 600));
    if (!mounted) return;
    setState(() {
      _stubProofValue =
          type == 'photo' ? 'stub-photo-${DateTime.now().millisecondsSinceEpoch}' : 'stub-signature-${DateTime.now().millisecondsSinceEpoch}';
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          type == 'photo' ? 'Photo captured (stub)' : 'Signature captured (stub)',
        ),
        backgroundColor: SombaTokens.colorSuccess,
        duration: const Duration(seconds: 2),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    final task = widget.task;

    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBgInverse,
        foregroundColor: SombaTokens.colorOnPrimary,
        title: Text(
          'Proof of Delivery',
          style: tt.titleLarge?.copyWith(color: SombaTokens.colorOnPrimary),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(SombaTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Task summary banner
            _TaskBanner(task: task),
            const SizedBox(height: SombaTokens.space4),

            // Method selector
            Card(
              child: Padding(
                padding: const EdgeInsets.all(SombaTokens.space4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Proof Method',
                      style: tt.labelLarge?.copyWith(color: SombaTokens.colorInk),
                    ),
                    const SizedBox(height: SombaTokens.space2),
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(
                          value: 'otp',
                          label: Text('OTP'),
                          icon: Icon(Icons.pin_outlined),
                        ),
                        ButtonSegment(
                          value: 'photo',
                          label: Text('Photo'),
                          icon: Icon(Icons.camera_alt_outlined),
                        ),
                        ButtonSegment(
                          value: 'signature',
                          label: Text('Sign'),
                          icon: Icon(Icons.draw_outlined),
                        ),
                      ],
                      selected: {_method},
                      onSelectionChanged: (s) {
                        setState(() {
                          _method = s.first;
                          _stubProofValue = null;
                        });
                      },
                      style: ButtonStyle(
                        backgroundColor: WidgetStateProperty.resolveWith((states) {
                          if (states.contains(WidgetState.selected)) {
                            return SombaTokens.colorPrimary;
                          }
                          return SombaTokens.colorSurface;
                        }),
                        foregroundColor: WidgetStateProperty.resolveWith((states) {
                          if (states.contains(WidgetState.selected)) {
                            return SombaTokens.colorOnPrimary;
                          }
                          return SombaTokens.colorInk2;
                        }),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: SombaTokens.space3),

            // Method-specific input
            Card(
              child: Padding(
                padding: const EdgeInsets.all(SombaTokens.space4),
                child: _MethodInput(
                  method: _method,
                  otpCtrl: _otpCtrl,
                  stubValue: _stubProofValue,
                  onCapture: _simulateCapture,
                ),
              ),
            ),
            const SizedBox(height: SombaTokens.space3),

            // Common fields card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(SombaTokens.space4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Delivery Details',
                      style: tt.labelLarge?.copyWith(color: SombaTokens.colorInk),
                    ),
                    const SizedBox(height: SombaTokens.space4),
                    TextFormField(
                      controller: _recipientCtrl,
                      textCapitalization: TextCapitalization.words,
                      textInputAction: TextInputAction.next,
                      decoration: const InputDecoration(
                        labelText: 'Recipient Name (optional)',
                        prefixIcon: Icon(Icons.person_outline),
                      ),
                    ),
                    const SizedBox(height: SombaTokens.space3),
                    TextFormField(
                      controller: _notesCtrl,
                      maxLines: 2,
                      textInputAction: TextInputAction.next,
                      decoration: const InputDecoration(
                        labelText: 'Notes (optional)',
                        prefixIcon: Icon(Icons.notes_outlined),
                      ),
                    ),
                    if (task.isDelivery) ...[
                      const SizedBox(height: SombaTokens.space3),
                      TextFormField(
                        controller: _codCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        inputFormatters: [
                          FilteringTextInputFormatter.allow(RegExp(r'^\d+\.?\d{0,2}')),
                        ],
                        textInputAction: TextInputAction.done,
                        decoration: const InputDecoration(
                          labelText: 'COD Amount Collected (USD, optional)',
                          prefixIcon: Icon(Icons.attach_money),
                          hintText: 'Leave blank if exact amount',
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            const SizedBox(height: SombaTokens.space5),

            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                minimumSize: const Size(double.infinity, 52),
                backgroundColor: SombaTokens.colorSuccess,
                foregroundColor: SombaTokens.colorOnPrimary,
              ),
              icon: _loading
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(
                          SombaTokens.colorOnPrimary,
                        ),
                      ),
                    )
                  : const Icon(Icons.verified_outlined),
              label: Text(_loading ? 'Submitting…' : 'Submit Proof'),
              onPressed: _loading ? null : _submit,
            ),
            const SizedBox(height: SombaTokens.space8),
          ],
        ),
      ),
    );
  }
}

// ── Sub-widgets ─────────────────────────────────────────────────────────────

class _TaskBanner extends StatelessWidget {
  final RiderTask task;
  const _TaskBanner({required this.task});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(SombaTokens.space4),
      decoration: BoxDecoration(
        color: SombaTokens.colorPrimary,
        borderRadius: BorderRadius.circular(SombaTokens.radiusMd),
      ),
      child: Row(
        children: [
          const Icon(Icons.local_shipping, color: SombaTokens.colorOnPrimary, size: 32),
          const SizedBox(width: SombaTokens.space3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Delivery Task',
                  style: tt.labelLarge?.copyWith(
                    color: SombaTokens.colorOnPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  task.id.length > 16 ? task.id.substring(0, 16) : task.id,
                  style: tt.bodySmall
                      ?.copyWith(color: Color.fromARGB(178, 255, 255, 255)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MethodInput extends StatelessWidget {
  final String method;
  final TextEditingController otpCtrl;
  final String? stubValue;
  final Future<void> Function(String type) onCapture;

  const _MethodInput({
    required this.method,
    required this.otpCtrl,
    required this.stubValue,
    required this.onCapture,
  });

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;

    if (method == 'otp') {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Customer OTP',
            style: tt.labelLarge?.copyWith(color: SombaTokens.colorInk),
          ),
          const SizedBox(height: SombaTokens.space2),
          Text(
            'Ask the customer for the 4-digit OTP sent to their phone.',
            style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
          ),
          const SizedBox(height: SombaTokens.space3),
          TextFormField(
            controller: otpCtrl,
            keyboardType: TextInputType.number,
            maxLength: 4,
            textAlign: TextAlign.center,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            style: tt.headlineMedium?.copyWith(
              letterSpacing: 12,
              color: SombaTokens.colorPrimary,
              fontWeight: FontWeight.w700,
            ),
            decoration: const InputDecoration(
              hintText: '• • • •',
              counterText: '',
            ),
          ),
        ],
      );
    }

    // Photo or signature stub
    final isPhoto = method == 'photo';
    final captured = stubValue != null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          isPhoto ? 'Delivery Photo' : 'Customer Signature',
          style: tt.labelLarge?.copyWith(color: SombaTokens.colorInk),
        ),
        const SizedBox(height: SombaTokens.space2),
        Text(
          isPhoto
              ? 'Take a photo of the delivered package or handoff.'
              : 'Have the customer sign on screen.',
          style: tt.bodySmall?.copyWith(color: SombaTokens.colorMuted),
        ),
        const SizedBox(height: SombaTokens.space4),
        GestureDetector(
          onTap: () => onCapture(method),
          child: AnimatedContainer(
            duration: SombaTokens.motionBase,
            height: 140,
            decoration: BoxDecoration(
              color: captured
                  ? SombaTokens.colorSuccessSoft
                  : SombaTokens.colorNeutralSoft,
              border: Border.all(
                color: captured ? SombaTokens.colorSuccess : SombaTokens.colorLine,
                width: 2,
              ),
              borderRadius: BorderRadius.circular(SombaTokens.radiusMd),
            ),
            child: Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    captured
                        ? Icons.check_circle
                        : (isPhoto ? Icons.camera_alt : Icons.draw),
                    size: 40,
                    color: captured ? SombaTokens.colorSuccess : SombaTokens.colorMuted,
                  ),
                  const SizedBox(height: SombaTokens.space2),
                  Text(
                    captured
                        ? (isPhoto ? 'Photo captured — tap to retake' : 'Signature captured — tap to redo')
                        : (isPhoto ? 'Tap to capture photo' : 'Tap to sign'),
                    style: tt.bodySmall?.copyWith(
                      color: captured
                          ? SombaTokens.colorSuccess
                          : SombaTokens.colorMuted,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
