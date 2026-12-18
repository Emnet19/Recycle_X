import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'api_endpoints.dart';
import 'api_logger.dart';

/// Thin HTTP client wrapper for RecycleX backend requests.
///
/// Request behavior is intentionally unchanged: the client keeps the existing
/// token refresh flow while delegating all development diagnostics to
/// [ApiLogger].
class ApiClient {
  ApiClient._();

  static const Duration _timeout = Duration(seconds: 15);

  static http.Client httpClient = http.Client();
  static String? _accessToken;
  static String? _refreshToken;
  static Future<void> Function(String accessToken, String refreshToken)? onTokensRefreshed;
  static Future<void> Function()? onSessionInvalidated;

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

  static Future<dynamic> get(String url, {bool auth = true}) =>
      _send('GET', url, auth: auth);

  static Future<dynamic> post(String url, Map<String, dynamic> body, {bool auth = true}) =>
      _send('POST', url, body: body, auth: auth);

  static Future<dynamic> patch(String url, Map<String, dynamic> body, {bool auth = true}) =>
      _send('PATCH', url, body: body, auth: auth);

  static Future<dynamic> delete(String url, {bool auth = true}) =>
      _send('DELETE', url, auth: auth);

  static Future<dynamic> _send(
    String method,
    String url, {
    Map<String, dynamic>? body,
    bool auth = true,
    bool allowRefreshRetry = true,
  }) async {
    final stopwatch = Stopwatch()..start();
    final uri = Uri.parse(url);
    final headers = _headers(auth: auth);
    final encodedBody = body == null ? null : jsonEncode(body);
    ApiLogger.request(method: method, uri: uri, headers: headers, body: body);

    late http.Response response;
    try {
      switch (method) {
        case 'GET':
          response = await httpClient.get(uri, headers: headers).timeout(_timeout);
          break;
        case 'POST':
          response = await httpClient
              .post(uri, headers: headers, body: encodedBody)
              .timeout(_timeout);
          break;
        case 'PATCH':
          response = await httpClient
              .patch(uri, headers: headers, body: encodedBody)
              .timeout(_timeout);
          break;
        case 'DELETE':
          response = await httpClient.delete(uri, headers: headers).timeout(_timeout);
          break;
        default:
          throw UnsupportedError('Unsupported HTTP method: $method');
      }
    } on TimeoutException {
      stopwatch.stop();
      ApiLogger.networkError(
        method: method,
        uri: uri,
        durationMs: stopwatch.elapsedMilliseconds,
        kind: 'Request timed out after ${_timeout.inSeconds}s',
      );
      throw const ApiException(
        statusCode: 408,
        message: 'Connection timed out. Please check your connection and try again.',
      );
    } catch (error) {
      stopwatch.stop();
      ApiLogger.networkError(
        method: method,
        uri: uri,
        durationMs: stopwatch.elapsedMilliseconds,
        kind: error is UnsupportedError ? error.message.toString() : 'Unable to reach the backend',
      );
      throw const ApiException(
        statusCode: 0,
        message: 'Unable to connect to the server. Please check your connection and try again.',
      );
    }

    stopwatch.stop();
    final parsed = _decodeBody(response.body);
    final description = _describeResponse(response.statusCode, parsed);
    ApiLogger.response(
      method: method,
      uri: uri,
      statusCode: response.statusCode,
      statusText: _statusText(response.statusCode),
      durationMs: stopwatch.elapsedMilliseconds,
      body: parsed,
    );

    if (response.statusCode == 401 &&
        auth &&
        allowRefreshRetry &&
        _refreshToken != null &&
        url != ApiEndpoints.refreshToken &&
        _isTokenExpired(parsed)) {
      final refreshed = await _tryRefreshTokens();
      if (refreshed) {
        return _send(method, url, body: body, auth: auth, allowRefreshRetry: false);
      }
    }

    return _handleResponse(response.statusCode, parsed, description);
  }

  static Future<bool> _tryRefreshTokens() async {
    final refreshToken = _refreshToken;
    if (refreshToken == null) return false;
    try {
      final data = await _send(
        'POST',
        ApiEndpoints.refreshToken,
        body: {'refreshToken': refreshToken},
        auth: false,
        allowRefreshRetry: false,
      );
      if (data is Map && data['tokens'] is Map) {
        final tokens = data['tokens'] as Map;
        final nextAccess = tokens['accessToken']?.toString();
        final nextRefresh = tokens['refreshToken']?.toString();
        if (nextAccess != null && nextRefresh != null) {
          setTokens(accessToken: nextAccess, refreshToken: nextRefresh);
          if (onTokensRefreshed != null) {
            await onTokensRefreshed!(nextAccess, nextRefresh);
          }
          return true;
        }
      }
    } catch (_) {
      clearTokens();
      if (onSessionInvalidated != null) await onSessionInvalidated!();
    }
    return false;
  }

  static bool _isTokenExpired(dynamic parsed) =>
      parsed is Map && parsed['errorCode'] == 'TOKEN_EXPIRED';

  static dynamic _decodeBody(String raw) {
    if (raw.isEmpty) return null;
    try {
      return jsonDecode(raw);
    } catch (_) {
      return {'message': raw};
    }
  }

  static String _describeResponse(int statusCode, dynamic body) {
    if (body is Map) {
      final baseMessage = body['message']?.toString();
      final details = body['details'];
      String? detailSummary;
      if (details is List && details.isNotEmpty) {
        detailSummary = details
            .whereType<Map>()
            .map((detail) => detail['path'] != null && detail['path'].toString().isNotEmpty
                ? '${detail['path']}: ${detail['message']}'
                : '${detail['message']}')
            .join('; ');
      }
      if (baseMessage != null && baseMessage.isNotEmpty) {
        return detailSummary != null && detailSummary.isNotEmpty
            ? '$baseMessage ($detailSummary)'
            : baseMessage;
      }
    }
    if (statusCode == 204) return 'No Content (completed successfully)';
    if (statusCode >= 200 && statusCode < 300) return 'Request succeeded';
    return 'Request failed';
  }

  static String _statusText(int code) {
    switch (code) {
      case 200:
        return 'OK';
      case 201:
        return 'Created';
      case 202:
        return 'Accepted';
      case 204:
        return 'No Content';
      case 400:
        return 'Bad Request';
      case 401:
        return 'Unauthorized';
      case 403:
        return 'Forbidden';
      case 404:
        return 'Not Found';
      case 408:
        return 'Request Timeout';
      case 409:
        return 'Conflict';
      case 429:
        return 'Too Many Requests';
      case 500:
        return 'Internal Server Error';
      case 503:
        return 'Service Unavailable';
      default:
        return code >= 200 && code < 300 ? 'Success' : 'Error';
    }
  }

  static dynamic _handleResponse(int statusCode, dynamic body, String description) {
    if (statusCode >= 200 && statusCode < 300) {
      if (body is Map<String, dynamic> && body.containsKey('data')) {
        if (body.containsKey('meta')) return {'data': body['data'], 'meta': body['meta']};
        return body['data'];
      }
      return body;
    }
    throw ApiException(statusCode: statusCode, message: description);
  }
}

class ApiException implements Exception {
  final int statusCode;
  final String message;
  const ApiException({required this.statusCode, required this.message});

  @override
  String toString() => 'ApiException($statusCode): $message';
}
