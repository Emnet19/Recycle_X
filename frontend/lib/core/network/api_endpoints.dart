import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import '../storage/session_storage.dart';

/// Centralized RecycleX backend URL configuration and endpoint definitions.
///
/// Resolution priority:
/// 1. Compile-time `--dart-define=API_BASE_URL=...` (or `RECYCLEX_API_URL=...`,
///    also compatible with `--dart-define-from-file=env.json`), e.g. for a
///    physical phone on the same Wi-Fi LAN:
///    `flutter run --dart-define=API_BASE_URL=http://<PC_LAN_IP>:5000/api/v1`
/// 2. Explicit runtime override (testing or custom server configuration).
/// 3. Persisted custom server URL saved via [saveRuntimeOverride] (survives
///    app restarts and sign-outs).
/// 3. Platform-aware development default:
///    - Android Emulator: `http://10.0.2.2:5000/api/v1`
///    - Physical Android Phone (USB `adb reverse`): `http://localhost:5000/api/v1`
///    - Web / Windows / macOS / Linux / iOS: `http://localhost:5000/api/v1`
class ApiEndpoints {
  ApiEndpoints._();

  static const String _envApiBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String _envRecycleXApiUrl = String.fromEnvironment('RECYCLEX_API_URL');
  static const MethodChannel _deviceChannel = MethodChannel('recyclex/device');

  static const String androidEmulatorDefaultBaseUrl = 'http://10.0.2.2:5000/api/v1';
  static const String localHostDefaultBaseUrl = 'http://localhost:5000/api/v1';

  static String? _runtimeOverride;
  static bool? _isAndroidEmulator;

  static bool get hasEnvironmentOverride =>
      _envApiBaseUrl.trim().isNotEmpty || _envRecycleXApiUrl.trim().isNotEmpty;

  static bool? get isAndroidEmulator => _isAndroidEmulator;

  static String _normalize(String url) => url.trim().replaceAll(RegExp(r'/+$'), '');

  /// Detects whether Android is an emulator and restores any persisted custom
  /// server URL before the app issues API requests.
  static Future<void> initialize() async {
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      try {
        _isAndroidEmulator = await _deviceChannel.invokeMethod<bool>('isEmulator');
      } on MissingPluginException {
        _isAndroidEmulator = null;
      } catch (_) {
        _isAndroidEmulator = null;
      }
    }

    if (!hasEnvironmentOverride) {
      final saved = await SessionStorage.readApiBaseUrl();
      if (saved != null && saved.trim().isNotEmpty) {
        try {
          setRuntimeOverride(saved);
        } catch (_) {
          await SessionStorage.clearApiBaseUrl();
        }
      }
    }
  }

  /// Resolves the active API base URL deterministically for the current platform.
  static String resolveBaseUrl({
    TargetPlatform? platformOverride,
    bool? isWebOverride,
    bool? isEmulatorOverride,
  }) {
    if (_envApiBaseUrl.trim().isNotEmpty) {
      return _normalize(_envApiBaseUrl);
    }
    if (_envRecycleXApiUrl.trim().isNotEmpty) {
      return _normalize(_envRecycleXApiUrl);
    }
    if (_runtimeOverride != null && _runtimeOverride!.trim().isNotEmpty) {
      return _normalize(_runtimeOverride!);
    }

    final isWeb = isWebOverride ?? kIsWeb;
    final platform = platformOverride ?? defaultTargetPlatform;
    if (!isWeb && platform == TargetPlatform.android) {
      final emulator = isEmulatorOverride ?? _isAndroidEmulator ?? true;
      return emulator ? androidEmulatorDefaultBaseUrl : localHostDefaultBaseUrl;
    }
    return localHostDefaultBaseUrl;
  }

  /// Sets an optional runtime override (primarily for controlled tests or diagnostics).
  /// Validates and applies an in-memory runtime override.
  static void setRuntimeOverride(String? url) {
    if (url == null || url.trim().isEmpty) {
      _runtimeOverride = null;
      return;
    }
    final normalized = _normalize(url);
    final parsed = Uri.tryParse(normalized);
    if (parsed == null || (parsed.scheme != 'http' && parsed.scheme != 'https') || parsed.host.isEmpty) {
      throw ArgumentError.value(url, 'url', 'Must be a valid http:// or https:// URL');
    }
    _runtimeOverride = normalized;
  }

  /// Persists a custom server URL across app restarts (e.g. PC LAN IP on a physical phone).
  static Future<void> saveRuntimeOverride(String? url) async {
    if (url == null || url.trim().isEmpty) {
      _runtimeOverride = null;
      await SessionStorage.clearApiBaseUrl();
      return;
    }
    setRuntimeOverride(url);
    await SessionStorage.saveApiBaseUrl(_runtimeOverride);
  }

  static void clearRuntimeOverride() {
    _runtimeOverride = null;
  }

  static String get baseUrl => resolveBaseUrl();

  // Health check
  static String get health => '$baseUrl/health';

  // Auth
  static String get register => '$baseUrl/auth/register';
  static String get login => '$baseUrl/auth/login';
  static String get passwordResetRequest => '$baseUrl/auth/password-reset/request';
  static String get passwordResetValidate => '$baseUrl/auth/password-reset/validate';
  static String get passwordReset => '$baseUrl/auth/password-reset/reset';
  static String get refreshToken => '$baseUrl/auth/refresh-token';
  static String get logout => '$baseUrl/auth/logout';
  static String get me => '$baseUrl/auth/me';

  // Users
  static String get profile => '$baseUrl/users/profile';
  static String get users => '$baseUrl/users';
  static String get pendingUsers => '$baseUrl/users/pending';
  static String user(String id) => '$baseUrl/users/$id';
  static String approveUser(String id) => '$baseUrl/users/$id/approve';
  static String rejectUser(String id) => '$baseUrl/users/$id/reject';
  static String userStatus(String id) => '$baseUrl/users/$id/status';

  // Admin audit and pickup management
  static String get audit => '$baseUrl/audit';
  static String get adminCollections => '$baseUrl/collections';
  static String assignCollection(String id) => '$baseUrl/collections/$id/assign';
  static String adminCollectionStatus(String id) => '$baseUrl/collections/$id/status';

  // Collections
  static String get collections => '$baseUrl/collections';
  static String get myCollections => '$baseUrl/collections/my';
  static String myCollection(String id) => '$baseUrl/collections/my/$id';
  static String cancelMyCollection(String id) => '$baseUrl/collections/my/$id/cancel';
  static String get assignedCollections => '$baseUrl/collections/assigned';
  static String get availableCollections => '$baseUrl/collections/available';
  static String assignedCollection(String id) => '$baseUrl/collections/assigned/$id';
  static String assignedCollectionStatus(String id) => '$baseUrl/collections/assigned/$id/status';

  // Company
  static String get companyProfile => '$baseUrl/company/profile';
  static String get companyCollections => '$baseUrl/company/collections';
  static String companyCollection(String id) => '$baseUrl/company/collections/$id';
}
