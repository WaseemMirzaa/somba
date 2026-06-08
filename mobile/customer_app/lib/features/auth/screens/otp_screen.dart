import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/stores/cart_store.dart';
import '../../../app/home_shell.dart';

class OtpScreen extends StatefulWidget {
  final String identifier;
  final String purpose;

  const OtpScreen({
    super.key,
    required this.identifier,
    required this.purpose,
  });

  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  final _codeCtrl = TextEditingController();
  bool _loading = false;
  bool _resending = false;

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    final code = _codeCtrl.text.trim();
    if (code.length != 6) {
      _showError('Enter the 6-digit code');
      return;
    }
    setState(() => _loading = true);

    final session = SessionProvider.of(context);
    final api = session.api;

    try {
      final data = await api.post('/auth/otp/verify', {
        'identifier': widget.identifier,
        'purpose': widget.purpose,
        'code': code,
      });

      if (!mounted) return;

      if (data is Map<String, dynamic>) {
        final accessToken = data['accessToken'] as String?;
        if (accessToken != null) {
          session.signIn(token: accessToken);
          await CartProvider.of(context).fetchCart();
          if (!mounted) return;
          Navigator.of(context).pushAndRemoveUntil(
            MaterialPageRoute<void>(builder: (_) => const HomeShell()),
            (_) => false,
          );
          return;
        }
        // verified: true — email verified but tokens not issued yet (unusual)
        if (data['verified'] == true) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Verification successful! Please sign in.'),
              backgroundColor: SombaTokens.colorSuccess,
            ),
          );
          // Pop back to login
          Navigator.of(context).popUntil((r) => r.isFirst);
          return;
        }
      }
      _showError('Unexpected server response');
    } on ApiException catch (e) {
      if (mounted) _showError(_friendlyError(e.message));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resend() async {
    setState(() => _resending = true);
    final api = SessionProvider.of(context).api;
    try {
      await api.post('/auth/otp/resend', {
        'identifier': widget.identifier,
        'purpose': widget.purpose,
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Code resent — check your inbox.'),
            backgroundColor: SombaTokens.colorSuccess,
          ),
        );
      }
    } on ApiException catch (e) {
      if (mounted) _showError(_friendlyError(e.message));
    } finally {
      if (mounted) setState(() => _resending = false);
    }
  }

  String _friendlyError(String code) {
    switch (code) {
      case 'AUTH.OTP_EXPIRED':
        return 'Code expired. Request a new one.';
      case 'AUTH.OTP_MAX_ATTEMPTS':
        return 'Too many attempts. Request a new code.';
      case 'AUTH.OTP_INVALID':
        return 'Invalid code. Please try again.';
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

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: SombaTokens.colorBg,
      appBar: AppBar(
        backgroundColor: SombaTokens.colorBg,
        elevation: 0,
        foregroundColor: SombaTokens.colorInk,
        title: Text('Verify Code', style: tt.titleLarge),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(
            horizontal: SombaTokens.space6,
            vertical: SombaTokens.space8,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Icon(
                Icons.mark_email_read_outlined,
                size: 64,
                color: SombaTokens.colorPrimary,
              ),
              SizedBox(height: SombaTokens.space4),
              Text(
                'Check your inbox',
                style: tt.headlineSmall?.copyWith(color: SombaTokens.colorInk),
                textAlign: TextAlign.center,
              ),
              SizedBox(height: SombaTokens.space2),
              Text(
                'We sent a 6-digit code to\n${widget.identifier}',
                style: tt.bodyMedium?.copyWith(color: SombaTokens.colorMuted),
                textAlign: TextAlign.center,
              ),
              SizedBox(height: SombaTokens.space8),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(SombaTokens.space6),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      TextFormField(
                        controller: _codeCtrl,
                        keyboardType: TextInputType.number,
                        textAlign: TextAlign.center,
                        maxLength: 6,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        style: tt.headlineMedium?.copyWith(
                          letterSpacing: SombaTokens.space4,
                          color: SombaTokens.colorInk,
                        ),
                        decoration: const InputDecoration(
                          hintText: '000000',
                          counterText: '',
                        ),
                      ),
                      SizedBox(height: SombaTokens.space6),
                      ElevatedButton(
                        onPressed: _loading ? null : _verify,
                        child: _loading
                            ? const SizedBox(
                                height: 20,
                                width: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  valueColor: AlwaysStoppedAnimation<Color>(
                                    SombaTokens.colorOnAccent,
                                  ),
                                ),
                              )
                            : const Text('Verify'),
                      ),
                    ],
                  ),
                ),
              ),
              SizedBox(height: SombaTokens.space4),
              Center(
                child: _resending
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : TextButton(
                        onPressed: _resend,
                        child: Text(
                          "Didn't receive a code? Resend",
                          style: TextStyle(color: SombaTokens.colorAccent),
                        ),
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
