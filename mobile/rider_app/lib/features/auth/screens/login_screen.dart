import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../app/home_shell.dart';
import 'first_password_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifierCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscure = true;
  bool _loading = false;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _loading = true);

    final session = SessionProvider.of(context);
    final api = session.api;

    try {
      final data = await api.post('/auth/login', {
        'identifier': _identifierCtrl.text.trim(),
        'password': _passwordCtrl.text,
      }) as Map<String, dynamic>;

      if (!mounted) return;

      final accessToken = data['accessToken'] as String?;
      if (accessToken == null) {
        _showError('Unexpected response from server');
        return;
      }

      final user = data['user'] as Map<String, dynamic>?;
      final mustSetPassword = user?['mustSetPassword'] as bool? ?? false;
      final riderOnline = user?['riderOnline'] as bool? ?? false;
      final userId = user?['id'] as String?;

      session.signIn(
        token: accessToken,
        userId: userId,
        mustSetPassword: mustSetPassword,
        isOnline: riderOnline,
      );

      if (!mounted) return;

      if (mustSetPassword) {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute<void>(builder: (_) => const FirstPasswordScreen()),
        );
      } else {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute<void>(builder: (_) => const HomeShell()),
        );
      }
    } on ApiException catch (e) {
      if (mounted) _showError(_friendlyError(e.message));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _friendlyError(String code) {
    switch (code) {
      case 'AUTH.INVALID_CREDENTIALS':
        return 'Invalid email/phone or password.';
      case 'AUTH.ACCOUNT_SUSPENDED':
        return 'This account has been suspended.';
      case 'AUTH.ACCOUNT_PENDING_VERIFICATION':
        return 'Please verify your account first.';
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
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(
            horizontal: SombaTokens.space6,
            vertical: SombaTokens.space8,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: SombaTokens.space10),
              // Brand header with dark badge
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: SombaTokens.space6,
                  vertical: SombaTokens.space4,
                ),
                decoration: BoxDecoration(
                  color: SombaTokens.colorBgInverse,
                  borderRadius: BorderRadius.circular(SombaTokens.radiusLg),
                ),
                child: Column(
                  children: [
                    Text(
                      'Somba&Teka',
                      style: tt.headlineLarge?.copyWith(
                        color: SombaTokens.colorOnPrimary,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: SombaTokens.space1),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: SombaTokens.space3,
                        vertical: SombaTokens.space1,
                      ),
                      decoration: BoxDecoration(
                        color: SombaTokens.colorAccent,
                        borderRadius: BorderRadius.circular(SombaTokens.radiusPill),
                      ),
                      child: Text(
                        'RIDER',
                        style: tt.labelSmall?.copyWith(
                          color: SombaTokens.colorOnAccent,
                          letterSpacing: 1.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: SombaTokens.space8),
              Text(
                'Sign in to your account',
                style: tt.bodyLarge?.copyWith(color: SombaTokens.colorMuted),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: SombaTokens.space6),

              // Form card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(SombaTokens.space6),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        TextFormField(
                          controller: _identifierCtrl,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          decoration: const InputDecoration(
                            labelText: 'Email or Phone',
                            hintText: 'you@example.com or +243...',
                            prefixIcon: Icon(Icons.person_outline),
                          ),
                          validator: (v) => (v == null || v.trim().length < 3)
                              ? 'Enter a valid email or phone'
                              : null,
                        ),
                        const SizedBox(height: SombaTokens.space4),
                        TextFormField(
                          controller: _passwordCtrl,
                          obscureText: _obscure,
                          textInputAction: TextInputAction.done,
                          onFieldSubmitted: (_) => _submit(),
                          decoration: InputDecoration(
                            labelText: 'Password',
                            prefixIcon: const Icon(Icons.lock_outline),
                            suffixIcon: IconButton(
                              icon: Icon(
                                _obscure ? Icons.visibility_off : Icons.visibility,
                              ),
                              onPressed: () => setState(() => _obscure = !_obscure),
                            ),
                          ),
                          validator: (v) =>
                              (v == null || v.isEmpty) ? 'Password is required' : null,
                        ),
                        const SizedBox(height: SombaTokens.space6),
                        ElevatedButton(
                          onPressed: _loading ? null : _submit,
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
                              : const Text('Sign In'),
                        ),
                      ],
                    ),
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
