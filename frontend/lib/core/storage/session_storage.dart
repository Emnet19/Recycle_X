import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Persists authentication tokens and cached user metadata across app restarts
/// using platform secure storage (Keychain / EncryptedSharedPreferences / WebCrypto),
/// falling back gracefully to an in-memory map in headless tests.
class SessionStorage {
  SessionStorage._();

  static const _accessKey = 'recyclex_access_token';
  static const _refreshKey = 'recyclex_refresh_token';
  static const _userKey = 'recyclex_user_json';
  static const _serverUrlKey = 'recyclex_api_base_url';

  static const FlutterSecureStorage _storage = FlutterSecureStorage();
  static final Map<String, String> _memoryFallback = {};

  static Future<void> saveSession({
    required String accessToken,
    required String refreshToken,
    required Map<String, dynamic> userMap,
  }) async {
    await _write(_accessKey, accessToken);
    await _write(_refreshKey, refreshToken);
    await _write(_userKey, jsonEncode(userMap));
  }

  static Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await _write(_accessKey, accessToken);
    await _write(_refreshKey, refreshToken);
  }

  static Future<({String? accessToken, String? refreshToken, Map<String, dynamic>? userMap})>
      readSession() async {
    final accessToken = await _read(_accessKey);
    final refreshToken = await _read(_refreshKey);
    final rawUser = await _read(_userKey);
    Map<String, dynamic>? userMap;
    if (rawUser != null && rawUser.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawUser);
        if (decoded is Map) {
          userMap = decoded.cast<String, dynamic>();
        }
      } catch (_) {}
    }
    return (
      accessToken: accessToken,
      refreshToken: refreshToken,
      userMap: userMap,
    );
  }

  static Future<void> saveApiBaseUrl(String? url) async {
    if (url == null || url.trim().isEmpty) {
      await clearApiBaseUrl();
      return;
    }
    await _write(_serverUrlKey, url.trim());
  }

  static Future<String?> readApiBaseUrl() => _read(_serverUrlKey);

  static String _userExtrasKey(String userId) => 'recyclex_user_extras_$userId';

  static Future<void> saveUserExtras({
    required String userId,
    String? pickupAddress,
    String? avatarPath,
    bool? weeklyReminders,
  }) async {
    if (userId.trim().isEmpty) return;
    final current = await readUserExtras(userId);
    final next = <String, dynamic>{
      ...current,
      if (pickupAddress != null) 'pickupAddress': pickupAddress.trim(),
      if (avatarPath != null) 'avatarPath': avatarPath,
      if (weeklyReminders != null) 'weeklyReminders': weeklyReminders,
    };
    await _write(_userExtrasKey(userId), jsonEncode(next));
  }

  static Future<Map<String, dynamic>> readUserExtras(String userId) async {
    if (userId.trim().isEmpty) return {};
    final raw = await _read(_userExtrasKey(userId));
    if (raw == null || raw.isEmpty) return {};
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map) return decoded.cast<String, dynamic>();
    } catch (_) {}
    return {};
  }

  static Future<void> clearApiBaseUrl() async {
    _memoryFallback.remove(_serverUrlKey);
    try {
      await _storage.delete(key: _serverUrlKey);
    } on MissingPluginException {
      // Headless widget tests without platform channels.
    } catch (_) {}
  }

  static Future<void> clearSession() async {
    _memoryFallback.remove(_accessKey);
    _memoryFallback.remove(_refreshKey);
    _memoryFallback.remove(_userKey);
    try {
      await _storage.delete(key: _accessKey);
      await _storage.delete(key: _refreshKey);
      await _storage.delete(key: _userKey);
    } on MissingPluginException {
      // Headless widget tests without platform channels.
    } catch (_) {}
  }

  static Future<void> _write(String key, String value) async {
    _memoryFallback[key] = value;
    try {
      await _storage.write(key: key, value: value);
    } on MissingPluginException {
      // Headless widget tests without platform channels.
    } catch (_) {}
  }

  static Future<String?> _read(String key) async {
    try {
      final value = await _storage.read(key: key);
      if (value != null) return value;
    } on MissingPluginException {
      // Headless widget tests without platform channels.
    } catch (_) {}
    return _memoryFallback[key];
  }
}
