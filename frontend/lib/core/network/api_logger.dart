import 'dart:convert';

import 'package:flutter/foundation.dart';

/// Development-only terminal logger for API and session diagnostics.
///
/// Logs are deliberately disabled in release/profile builds. Values are
/// redacted before formatting so request tracing never becomes a source of
/// passwords, tokens, or personal data leakage.
class ApiLogger {
  ApiLogger._();

  static bool _enabled = kDebugMode;
  static const int _maxValueLength = 1200;

  static bool get enabled => kDebugMode && _enabled;

  static void configure({bool enabled = true}) {
    _enabled = enabled;
  }

  static void request({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    dynamic body,
  }) {
    if (!enabled) return;
    _box('HTTP REQUEST', [
      '$method ${_endpoint(uri)}',
      if (uri.queryParameters.isNotEmpty) 'Query Parameters: ${_format(uri.queryParameters)}',
      'Headers: ${_format(headers)}',
      if (body != null) 'Body: ${_format(body)}',
    ]);
  }

  static void response({
    required String method,
    required Uri uri,
    required int statusCode,
    required String statusText,
    required int durationMs,
    dynamic body,
  }) {
    if (!enabled) return;
    final success = statusCode >= 200 && statusCode < 400;
    _box(success ? 'HTTP RESPONSE  [OK]' : 'HTTP ERROR  [FAILED]', [
      '$statusCode $statusText',
      '$method ${_endpoint(uri)}',
      'Duration: ${durationMs}ms',
      'Response: ${_format(body)}',
    ]);
  }

  static void networkError({
    required String method,
    required Uri uri,
    required int durationMs,
    required String kind,
  }) {
    if (!enabled) return;
    _box('HTTP ERROR  [NETWORK]', [
      '$method ${_endpoint(uri)}',
      'Duration: ${durationMs}ms',
      'Message: $kind',
    ]);
  }

  static void authState(String message) {
    if (!enabled) return;
    debugPrint('[RECYCLEX AUTH] $message');
  }

  static void navigation(String message) {
    if (!enabled) return;
    debugPrint('[RECYCLEX NAV] $message');
  }

  static void config(String baseUrl) {
    if (!enabled) return;
    final uri = Uri.tryParse(baseUrl);
    if (uri == null) {
      debugPrint('[RECYCLEX CONFIG] API base URL unavailable');
      return;
    }
    final port = uri.hasPort ? ':${uri.port}' : '';
    debugPrint('[RECYCLEX CONFIG] API base URL: ${uri.scheme}://${uri.host}$port${uri.path}');
  }

  static String _endpoint(Uri uri) {
    final port = uri.hasPort ? ':${uri.port}' : '';
    return '${uri.scheme}://${uri.host}$port${uri.path.isEmpty ? '/' : uri.path}';
  }

  static String _format(dynamic value) {
    final redacted = _redact(value);
    String result;
    try {
      result = jsonEncode(redacted);
    } catch (_) {
      result = redacted.toString();
    }
    if (result.length > _maxValueLength) {
      return '${result.substring(0, _maxValueLength)}… [truncated]';
    }
    return result;
  }

  static dynamic _redact(dynamic value, [String? key]) {
    if (key != null && _isSensitiveKey(key)) return '<redacted>';
    if (value is Map) {
      return value.map((k, v) => MapEntry(k.toString(), _redact(v, k.toString())));
    }
    if (value is Iterable) return value.map((item) => _redact(item)).toList();
    return value;
  }

  static bool _isSensitiveKey(String key) {
    final normalized = key.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
    return normalized.contains('password') ||
        normalized.contains('token') ||
        normalized.contains('authorization') ||
        normalized.contains('secret') ||
        normalized == 'email' ||
        normalized.contains('phone') ||
        normalized.contains('fullname') ||
        normalized == 'address' ||
        normalized == 'street' ||
        normalized == 'notes' ||
        normalized.contains('registrationnumber') ||
        normalized.contains('coordinates');
  }

  static void _box(String title, List<String> lines) {
    const border = '────────────────────────────────────────────────────────────';
    debugPrint('┌$border');
    debugPrint('│ $title');
    for (final line in lines) {
      debugPrint('│ $line');
    }
    debugPrint('└$border');
  }
}
