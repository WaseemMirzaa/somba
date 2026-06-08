import 'dart:convert';
import 'package:http/http.dart' as http;

/// API client for Somba&Teka backend.
/// Unwraps the standard { ok: true, data: T } envelope.
/// All responses return the `data` field directly.
class ApiClient {
  static const String _baseUrl = 'http://localhost:3000';

  final http.Client _http;
  String? _token;

  ApiClient({http.Client? client}) : _http = client ?? http.Client();

  void setToken(String token) => _token = token;
  void clearToken() => _token = null;
  bool get isAuthenticated => _token != null;

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  dynamic _unwrap(http.Response response) {
    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (response.body.isEmpty) return null;
      final body = json.decode(response.body);
      if (body is Map<String, dynamic> && body['ok'] == true) {
        return body['data'];
      }
      return body;
    }
    // Parse error envelope
    String message = 'HTTP ${response.statusCode}';
    try {
      final body = json.decode(response.body) as Map<String, dynamic>;
      if (body['ok'] == false && body['error'] is Map) {
        message = (body['error'] as Map<String, dynamic>)['code'] as String? ?? message;
      }
    } catch (_) {}
    throw ApiException(statusCode: response.statusCode, message: message);
  }

  Future<dynamic> get(String endpoint) async {
    final uri = Uri.parse('$_baseUrl$endpoint');
    final response = await _http.get(uri, headers: _headers);
    return _unwrap(response);
  }

  Future<dynamic> post(String endpoint, Map<String, dynamic> body) async {
    final uri = Uri.parse('$_baseUrl$endpoint');
    final response = await _http.post(
      uri,
      headers: _headers,
      body: json.encode(body),
    );
    return _unwrap(response);
  }

  Future<dynamic> put(String endpoint, Map<String, dynamic> body) async {
    final uri = Uri.parse('$_baseUrl$endpoint');
    final response = await _http.put(
      uri,
      headers: _headers,
      body: json.encode(body),
    );
    return _unwrap(response);
  }

  Future<dynamic> delete(String endpoint) async {
    final uri = Uri.parse('$_baseUrl$endpoint');
    final response = await _http.delete(uri, headers: _headers);
    return _unwrap(response);
  }

  void dispose() => _http.close();
}

class ApiException implements Exception {
  final int statusCode;
  final String message;

  const ApiException({required this.statusCode, required this.message});

  @override
  String toString() => 'ApiException($statusCode): $message';
}
