import 'dart:convert';
import 'package:http/http.dart' as http;

/// Thin HTTP client wrapper for RecycleX backend.
class ApiClient {
  ApiClient._();

  static String? _accessToken;
  static String? _refreshToken;

  static String? get accessToken => _accessToken;
  static String? get refreshToken => _refreshToken;

  static void setTokens({String? accessToken, String? refreshToken}) {
    _accessToken = accessToken ?? _accessToken;
    _refreshToken = refreshToken ?? _refreshToken;
  }

  static void clearTokens() {
    _accessToken = null;
    _refreshToken = null;
  }

  static Map<String, String> _headers({bool json = true, bool auth = true}) => {
        if (json) 'Content-Type': 'application/json',
        if (auth && _accessToken != null) 'Authorization': 'Bearer $_accessToken',
      };

  static Future<dynamic> get(String url, {bool auth = true}) async {
    final response = await http.get(Uri.parse(url), headers: _headers(auth: auth));
    return _handleResponse(response);
  }

  static Future<dynamic> post(String url, Map<String, dynamic> body,
      {bool auth = true}) async {
    final response = await http.post(
      Uri.parse(url),
      headers: _headers(auth: auth),
      body: jsonEncode(body),
    );
    return _handleResponse(response);
  }

  static Future<dynamic> patch(String url, Map<String, dynamic> body,
      {bool auth = true}) async {
    final response = await http.patch(
      Uri.parse(url),
      headers: _headers(auth: auth),
      body: jsonEncode(body),
    );
    return _handleResponse(response);
  }

  static Future<dynamic> delete(String url, {bool auth = true}) async {
    final response = await http.delete(Uri.parse(url), headers: _headers(auth: auth));
    return _handleResponse(response);
  }

  static dynamic _handleResponse(http.Response response) {
    dynamic body;
    if (response.body.isNotEmpty) {
      try {
        body = jsonDecode(response.body);
      } catch (_) {
        body = {'message': response.body};
      }
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (body is Map<String, dynamic> && body.containsKey('data')) {
        return body['data'];
      }
      return body;
    }

    final message = (body is Map && body['message'] is String)
        ? body['message'] as String
        : 'Request failed';
    throw ApiException(statusCode: response.statusCode, message: message);
  }
}

class ApiException implements Exception {
  final int statusCode;
  final String message;
  const ApiException({required this.statusCode, required this.message});

  @override
  String toString() => 'ApiException($statusCode): $message';
}
