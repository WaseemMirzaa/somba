import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'core/api/api_client.dart';
import 'core/stores/session_store.dart';
import 'theme/app_theme.dart';
import 'features/auth/screens/splash_screen.dart';

void main() {
  runApp(const RiderApp());
}

class RiderApp extends StatefulWidget {
  const RiderApp({super.key});

  @override
  State<RiderApp> createState() => _RiderAppState();
}

class _RiderAppState extends State<RiderApp> {
  late final ApiClient _api;
  late final SessionNotifier _session;

  @override
  void initState() {
    super.initState();
    _api = ApiClient();
    _session = SessionNotifier(api: _api);
  }

  @override
  void dispose() {
    _api.dispose();
    _session.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SessionProvider(
      session: _session,
      child: MaterialApp(
        title: 'Somba&Teka Rider',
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
    );
  }
}
