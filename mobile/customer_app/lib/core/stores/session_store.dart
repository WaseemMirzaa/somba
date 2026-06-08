import 'package:flutter/widgets.dart';
import '../api/api_client.dart';

/// Holds authentication state and owns the ApiClient token lifecycle.
class SessionNotifier extends ChangeNotifier {
  final ApiClient api;
  String? _token;
  String? _userId;

  SessionNotifier({required this.api});

  String? get token => _token;
  String? get userId => _userId;
  bool get isAuthenticated => _token != null;

  /// Called after successful login or OTP verification.
  void signIn({required String token, String? userId}) {
    _token = token;
    _userId = userId;
    api.setToken(token);
    notifyListeners();
  }

  void signOut() {
    _token = null;
    _userId = null;
    api.clearToken();
    notifyListeners();
  }
}

/// InheritedNotifier that makes [SessionNotifier] available in the widget tree.
class SessionProvider extends InheritedNotifier<SessionNotifier> {
  const SessionProvider({
    Key? key,
    required SessionNotifier session,
    required Widget child,
  }) : super(key: key, notifier: session, child: child);

  static SessionNotifier of(BuildContext context) {
    final p = context.dependOnInheritedWidgetOfExactType<SessionProvider>();
    assert(p != null, 'SessionProvider not found in widget tree');
    return p!.notifier!;
  }
}
