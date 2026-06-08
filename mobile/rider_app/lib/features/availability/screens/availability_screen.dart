import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';

class AvailabilityScreen extends StatefulWidget {
  const AvailabilityScreen({super.key});

  @override
  State<AvailabilityScreen> createState() => _AvailabilityScreenState();
}

class _AvailabilityScreenState extends State<AvailabilityScreen> {
  bool _toggling = false;

  Future<void> _toggle() async {
    final session = SessionProvider.of(context);
    final newOnline = !session.isOnline;
    setState(() => _toggling = true);

    try {
      await session.api.put('/rider/availability', {'online': newOnline});
      if (!mounted) return;
      session.setOnline(newOnline);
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
      if (mounted) setState(() => _toggling = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionProvider.of(context);
    final isOnline = session.isOnline;
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBgInverse,
        foregroundColor: SombaTokens.colorOnPrimary,
        title: Text(
          'Availability',
          style: tt.titleLarge?.copyWith(color: SombaTokens.colorOnPrimary),
        ),
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(SombaTokens.space8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Status ring
              AnimatedContainer(
                duration: SombaTokens.motionBase,
                width: 160,
                height: 160,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isOnline
                      ? SombaTokens.colorSuccessSoft
                      : SombaTokens.colorNeutralSoft,
                  border: Border.all(
                    color: isOnline
                        ? SombaTokens.colorSuccess
                        : SombaTokens.colorNeutral,
                    width: 4,
                  ),
                ),
                child: Center(
                  child: Icon(
                    isOnline ? Icons.wifi : Icons.wifi_off,
                    size: 64,
                    color: isOnline
                        ? SombaTokens.colorSuccess
                        : SombaTokens.colorMuted,
                  ),
                ),
              ),
              const SizedBox(height: SombaTokens.space6),
              AnimatedSwitcher(
                duration: SombaTokens.motionBase,
                child: Text(
                  isOnline ? 'You are ONLINE' : 'You are OFFLINE',
                  key: ValueKey(isOnline),
                  style: tt.headlineMedium?.copyWith(
                    color: isOnline
                        ? SombaTokens.colorSuccess
                        : SombaTokens.colorMuted,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(height: SombaTokens.space2),
              Text(
                isOnline
                    ? 'You are visible to dispatch and can receive tasks.'
                    : 'You are hidden from dispatch. No new tasks will be assigned.',
                style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: SombaTokens.space10),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: isOnline
                        ? SombaTokens.colorDanger
                        : SombaTokens.colorSuccess,
                    foregroundColor: SombaTokens.colorOnPrimary,
                    minimumSize: const Size(double.infinity, 56),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(SombaTokens.radiusMd),
                    ),
                  ),
                  icon: _toggling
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
                      : Icon(isOnline ? Icons.power_off : Icons.power),
                  label: Text(
                    _toggling
                        ? 'Updating…'
                        : isOnline
                            ? 'Go Offline'
                            : 'Go Online',
                    style: tt.labelLarge?.copyWith(
                      color: SombaTokens.colorOnPrimary,
                      fontSize: 16,
                    ),
                  ),
                  onPressed: _toggling ? null : _toggle,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
