import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'core/api/api_client.dart';
import 'core/stores/session_store.dart';
import 'core/stores/cart_store.dart';
import 'theme/app_theme.dart';
import 'features/auth/screens/splash_screen.dart';

void main() {
  runApp(const CustomerApp());
}

class CustomerApp extends StatefulWidget {
  const CustomerApp({super.key});

  @override
  State<CustomerApp> createState() => _CustomerAppState();
}

class _CustomerAppState extends State<CustomerApp> {
  late final ApiClient _api;
  late final SessionNotifier _session;
  late final CartNotifier _cart;

  @override
  void initState() {
    super.initState();
    _api = ApiClient();
    _session = SessionNotifier(api: _api);
    _cart = CartNotifier(_api);
  }

  @override
  void dispose() {
    _api.dispose();
    _session.dispose();
    _cart.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SessionProvider(
      session: _session,
      child: CartProvider(
        cart: _cart,
        child: MaterialApp(
          title: 'Somba&Teka Customer',
          theme: AppTheme.light(),
          debugShowCheckedModeBanner: false,
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          supportedLocales: const [
            Locale('en', ''),
            Locale('fr', ''),
          ],
          home: const SplashScreen(),
        ),
      ),
    );
  }
}
