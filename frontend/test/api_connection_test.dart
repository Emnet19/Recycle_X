import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:recycle_x/components/app_ui.dart';
import 'package:recycle_x/core/network/api_client.dart';
import 'package:recycle_x/core/network/api_endpoints.dart';
import 'package:recycle_x/core/storage/session_storage.dart';
import 'package:recycle_x/features/auth/providers/auth_provider.dart';

void main() {
  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    ApiEndpoints.clearRuntimeOverride();
  });

  tearDown(() {
    ApiEndpoints.clearRuntimeOverride();
    ApiClient.httpClient = http.Client();
    ApiClient.clearTokens();
  });

  group('Centralized API base URL resolution', () {
    test('uses 10.0.2.2 on Android emulator, LAN IP on physical Android, localhost on Web/Desktop, and keeps release separate', () {
      expect(
        ApiEndpoints.resolveBaseUrl(
          platformOverride: TargetPlatform.android,
          isWebOverride: false,
          isEmulatorOverride: true,
          isReleaseOverride: false,
        ),
        'http://10.0.2.2:5000/api/v1',
      );
      expect(
        ApiEndpoints.resolveBaseUrl(
          platformOverride: TargetPlatform.android,
          isWebOverride: false,
          isEmulatorOverride: false,
          isReleaseOverride: false,
        ),
        ApiEndpoints.physicalAndroidDevBaseUrl,
      );
      expect(
        ApiEndpoints.resolveBaseUrl(
          platformOverride: TargetPlatform.android,
          isWebOverride: false,
          isEmulatorOverride: false,
          isReleaseOverride: true,
        ),
        ApiEndpoints.localHostDefaultBaseUrl,
      );
      expect(
        ApiEndpoints.resolveBaseUrl(
          platformOverride: TargetPlatform.windows,
          isWebOverride: false,
          isReleaseOverride: false,
        ),
        'http://localhost:5000/api/v1',
      );
      expect(
        ApiEndpoints.resolveBaseUrl(
          platformOverride: TargetPlatform.android,
          isWebOverride: true,
          isReleaseOverride: false,
        ),
        'http://localhost:5000/api/v1',
      );
      expect(
        ApiEndpoints.resolveBaseUrl(
          platformOverride: TargetPlatform.iOS,
          isWebOverride: false,
          isReleaseOverride: false,
        ),
        'http://localhost:5000/api/v1',
      );
    });

    test('persisted server URL survives logout and app restart initialization', () async {
      await ApiEndpoints.saveRuntimeOverride('http://192.168.100.52:5000/api/v1/');
      await SessionStorage.clearSession();
      ApiEndpoints.clearRuntimeOverride();
      await ApiEndpoints.initialize();

      expect(ApiEndpoints.baseUrl, 'http://192.168.100.52:5000/api/v1');
      await ApiEndpoints.saveRuntimeOverride(null);
    });

    test('supports custom LAN IP override and normalizes trailing slashes', () {
      ApiEndpoints.setRuntimeOverride('http://192.168.1.42:5000/api/v1/');
      expect(
        ApiEndpoints.resolveBaseUrl(platformOverride: TargetPlatform.android, isWebOverride: false),
        'http://192.168.1.42:5000/api/v1',
      );
      expect(ApiEndpoints.login, 'http://192.168.1.42:5000/api/v1/auth/login');
      expect(ApiEndpoints.health, 'http://192.168.1.42:5000/api/v1/health');
    });

    test('rejects invalid URL overrides', () {
      expect(() => ApiEndpoints.setRuntimeOverride('not-a-url'), throwsArgumentError);
    });

    test('clearing auth session does not revert Android base URL to localhost', () async {
      await SessionStorage.clearSession();
      expect(
        ApiEndpoints.resolveBaseUrl(platformOverride: TargetPlatform.android, isWebOverride: false),
        'http://10.0.2.2:5000/api/v1',
      );
    });
  });

  group('User-friendly network error handling', () {
    test('maps SocketException / ClientException to short user-friendly message without faking success', () async {
      ApiClient.httpClient = MockClient((_) async {
        throw const SocketException('Connection refused', osError: OSError('Connection refused', 111));
      });

      final auth = AuthProvider();
      final loginOk = await auth.signInWithEmail(
        email: 'user@recyclex.test',
        password: 'Password123!@#',
      );
      expect(loginOk, isFalse);
      expect(auth.isAuthenticated, isFalse);
      expect(auth.error, 'Unable to connect to the server. Please check your connection and try again.');
      expect(auth.error, isNot(contains('SocketException')));
      expect(auth.error, isNot(contains('errno')));

      final reg = await auth.registerWithEmail(
        email: 'newuser@recyclex.test',
        password: 'Password123!@#',
        fullName: 'New User',
        phoneNumber: '+251911223344',
      );
      expect(reg.success, isFalse);
      expect(auth.error, 'Unable to connect to the server. Please check your connection and try again.');
    });

    test('maps TimeoutException and friendlyApiError cleanly', () async {
      ApiClient.httpClient = MockClient((_) async {
        throw TimeoutException('Timed out');
      });

      final auth = AuthProvider();
      final ok = await auth.signInWithEmail(
        email: 'user@recyclex.test',
        password: 'Password123!@#',
      );
      expect(ok, isFalse);
      expect(auth.error, 'Connection timed out. Please check your connection and try again.');
      expect(
        friendlyApiError('ClientException with SocketException: Connection refused, errno = 111'),
        'Unable to connect to the server. Please check your connection and try again.',
      );
    });
  });
}
