import 'package:flutter/widgets.dart';
import '../api/api_client.dart';

/// Holds authentication and rider availability state.
/// Owns the ApiClient token lifecycle.
class SessionNotifier extends ChangeNotifier {
  final ApiClient api;
  String? _token;
  String? _userId;
  bool _mustSetPassword = false;
  bool _isOnline = false;

  SessionNotifier({required this.api});

  String? get token => _token;
  String? get userId => _userId;
  bool get isAuthenticated => _token != null;
  bool get mustSetPassword => _mustSetPassword;
  bool get isOnline => _isOnline;

  void signIn({
    required String token,
    String? userId,
    bool mustSetPassword = false,
    bool isOnline = false,
  }) {
    _token = token;
    _userId = userId;
    _mustSetPassword = mustSetPassword;
    _isOnline = isOnline;
    api.setToken(token);
    notifyListeners();
  }

  void clearFirstPasswordFlag() {
    _mustSetPassword = false;
    notifyListeners();
  }

  void setOnline(bool online) {
    _isOnline = online;
    notifyListeners();
  }

  void signOut() {
    _token = null;
    _userId = null;
    _mustSetPassword = false;
    _isOnline = false;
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
