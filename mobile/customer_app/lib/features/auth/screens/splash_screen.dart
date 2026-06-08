import 'package:flutter/material.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/stores/session_store.dart';
import '../../../core/stores/cart_store.dart';
import '../../../app/home_shell.dart';
import 'login_screen.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    _navigate();
  }

  Future<void> _navigate() async {
    await Future<void>.delayed(const Duration(milliseconds: 1500));
    if (!mounted) return;

    final session = SessionProvider.of(context);
    if (session.isAuthenticated) {
      // Prefetch cart before entering the shell
      await CartProvider.of(context).fetchCart();
      if (!mounted) return;
      _goHome();
    } else {
      _goLogin();
    }
  }

  void _goHome() {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const HomeShell()),
    );
  }

  void _goLogin() {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: SombaTokens.colorPrimary,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              'Somba&Teka',
              style: Theme.of(context).textTheme.displayLarge?.copyWith(
                    color: SombaTokens.colorOnPrimary,
                  ),
            ),
            SizedBox(height: SombaTokens.space2),
            Text(
              'Customer',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    color: Color.fromARGB(204, 255, 255, 255), // colorOnPrimary @80%
                  ),
            ),
            SizedBox(height: SombaTokens.space12),
            const CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(SombaTokens.colorOnPrimary),
              strokeWidth: 2,
            ),
          ],
        ),
      ),
    );
  }
}
