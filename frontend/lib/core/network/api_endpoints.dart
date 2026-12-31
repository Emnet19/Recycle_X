import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import '../storage/session_storage.dart';

/// Centralized RecycleX backend URL configuration and endpoint definitions.
///
/// Separation of concerns:
/// - **Production (`kReleaseMode`)**: reads `--dart-define=PROD_API_BASE_URL=...`
///   or `--dart-define=API_BASE_URL=...` so development LAN IPs are never baked
///   into release binaries.
/// - **Development (`!kReleaseMode`)** resolution priority:
///   1. `--dart-define=API_BASE_URL=...` (or `RECYCLEX_API_URL=...`, including
///      `--dart-define-from-file=env.json`).
///   2. Persisted runtime override saved from the Server Connection dialog.
///   3. Platform-aware development defaults:
///      - Android Emulator: `http://10.0.2.2:5000/api/v1`
///      - Physical Android Phone (same Wi-Fi LAN): `http://192.168.100.52:5000/api/v1`
///      - Web / Windows / macOS / Linux / iOS: `http://localhost:5000/api/v1`
class ApiEndpoints {
  ApiEndpoints._();

  static const String _envProdApiBaseUrl = String.fromEnvironment('PROD_API_BASE_URL');
  static const String _envApiBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String _envRecycleXApiUrl = String.fromEnvironment('RECYCLEX_API_URL');
  static const MethodChannel _deviceChannel = MethodChannel('recyclex/device');

  static const String androidEmulatorDefaultBaseUrl = 'http://10.0.2.2:5000/api/v1';
  static const String physicalAndroidDevBaseUrl = 'http://192.168.100.52:5000/api/v1';
  static const String localHostDefaultBaseUrl = 'http://localhost:5000/api/v1';

  static String? _runtimeOverride;
  static bool? _isAndroidEmulator;

  static bool get hasEnvironmentOverride =>
      _envApiBaseUrl.trim().isNotEmpty ||
      _envRecycleXApiUrl.trim().isNotEmpty ||
      (kReleaseMode && _envProdApiBaseUrl.trim().isNotEmpty);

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

    if (!kReleaseMode && !hasEnvironmentOverride) {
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

  /// Resolves the active API base URL deterministically for the current build mode and platform.
  static String resolveBaseUrl({
    TargetPlatform? platformOverride,
    bool? isWebOverride,
    bool? isEmulatorOverride,
    bool? isReleaseOverride,
  }) {
    final isRelease = isReleaseOverride ?? kReleaseMode;

    if (isRelease) {
      if (_envProdApiBaseUrl.trim().isNotEmpty) {
        return _normalize(_envProdApiBaseUrl);
      }
      if (_envApiBaseUrl.trim().isNotEmpty) {
        return _normalize(_envApiBaseUrl);
      }
      if (_envRecycleXApiUrl.trim().isNotEmpty) {
        return _normalize(_envRecycleXApiUrl);
      }
      return localHostDefaultBaseUrl;
    }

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
      return emulator ? androidEmulatorDefaultBaseUrl : physicalAndroidDevBaseUrl;
    }
    return localHostDefaultBaseUrl;
  }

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

  /// Persists a custom server URL across app restarts (e.g. updated PC LAN IP on a physical phone).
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

  // Notifications
  static String get notifications => '$baseUrl/notifications';
  static String get notificationUnreadCount => '$baseUrl/notifications/unread-count';
  static String get notificationPreferences => '$baseUrl/notifications/preferences';
  static String get readAllNotifications => '$baseUrl/notifications/read-all';
  static String readNotification(String id) => '$baseUrl/notifications/$id/read';
}
