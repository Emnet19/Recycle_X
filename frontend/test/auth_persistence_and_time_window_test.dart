import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:recycle_x/core/constants/app_strings.dart';
import 'package:recycle_x/core/network/api_client.dart';
import 'package:recycle_x/core/routing/app_router.dart';
import 'package:recycle_x/core/storage/session_storage.dart';
import 'package:recycle_x/features/auth/presentation/pages/splash_screen.dart';
import 'package:recycle_x/features/auth/providers/auth_provider.dart';
import 'package:recycle_x/features/collection/presentation/pages/schedule_pickup_page.dart';

void main() {
  setUp(() async {
    FlutterSecureStorage.setMockInitialValues({});
    await SessionStorage.clearSession();
    ApiClient.clearTokens();
  });

  tearDown(() {
    ApiClient.httpClient = http.Client();
    ApiClient.clearTokens();
  });

  Future<void> pumpSplash(WidgetTester tester, AuthProvider auth) async {
    await tester.pumpWidget(
      ChangeNotifierProvider<AuthProvider>.value(
        value: auth,
        child: MaterialApp(
          initialRoute: Routes.splash,
          onGenerateRoute: AppRouter.generateRoute,
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 1400));
    await tester.pumpAndSettle();
  }

  group('Session persistence & startup navigation', () {
    testWidgets('First launch without stored session routes to Onboarding', (tester) async {
      final auth = AuthProvider();
      await pumpSplash(tester, auth);

      expect(find.text(AppStrings.onboarding1Title), findsOneWidget);
      expect(find.byType(SplashScreen), findsNothing);
    });

    testWidgets('Valid persisted session routes directly to role dashboard without onboarding',
        (tester) async {
      await SessionStorage.saveSession(
        accessToken: 'valid-access',
        refreshToken: 'valid-refresh',
        userMap: {
          'id': 'cust-1',
          'email': 'customer@recyclex.test',
          'role': AppStrings.roleCustomer,
          'status': 'ACTIVE',
          'fullName': 'Dawit Mekonnen',
        },
      );

      ApiClient.httpClient = MockClient((request) async {
        if (request.url.path.endsWith('/auth/me')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'id': 'cust-1',
                'email': 'customer@recyclex.test',
                'role': AppStrings.roleCustomer,
                'status': 'ACTIVE',
                'fullName': 'Dawit Mekonnen',
                'isEmailVerified': true,
              },
            }),
            200,
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': []}), 200);
      });

      final auth = AuthProvider();
      await pumpSplash(tester, auth);

      expect(auth.isAuthenticated, isTrue);
      expect(find.text('Recycle smarter,\nrequest a pickup'), findsOneWidget);
      expect(find.text(AppStrings.onboarding1Title), findsNothing);
    });

    testWidgets('Expired/invalid session clears storage and routes safely to Onboarding',
        (tester) async {
      await SessionStorage.saveSession(
        accessToken: 'expired-access',
        refreshToken: 'expired-refresh',
        userMap: {
          'id': 'cust-1',
          'email': 'customer@recyclex.test',
          'role': AppStrings.roleCustomer,
        },
      );

      ApiClient.httpClient = MockClient((request) async {
        if (request.url.path.endsWith('/auth/me')) {
          return http.Response(
            jsonEncode({'success': false, 'errorCode': 'TOKEN_INVALID', 'message': 'Invalid'}),
            401,
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': []}), 200);
      });

      final auth = AuthProvider();
      await pumpSplash(tester, auth);

      expect(auth.isAuthenticated, isFalse);
      expect(find.text(AppStrings.onboarding1Title), findsOneWidget);
      final after = await SessionStorage.readSession();
      expect(after.accessToken, isNull);
    });
  });

  group('Request Pickup Time Window responsive alignment', () {
    testWidgets('Preferred date and Time window align with equal height and no overflow on narrow screens',
        (tester) async {
      ApiClient.httpClient = MockClient(
        (request) async => http.Response(jsonEncode({'success': true, 'data': []}), 200),
      );

      for (final size in [const Size(320, 640), const Size(360, 740), const Size(412, 915)]) {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1.0;

        await tester.pumpWidget(
          MaterialApp(
            home: SchedulePickupPage(key: ValueKey(size)),
          ),
        );
        await tester.pumpAndSettle();

        expect(tester.takeException(), isNull);
        await tester.ensureVisible(find.text('Time window'));
        expect(find.text('Preferred date'), findsOneWidget);
        expect(find.text('Time window'), findsOneWidget);

        if (size.width >= 360) {
          final dateRect = tester.getRect(find.text('12/18/2026'));
          final timeRect = tester.getRect(find.text('1:00 PM - 4:00 PM'));
          expect((dateRect.center.dy - timeRect.center.dy).abs(), lessThan(4.0));
        }
      }
      tester.view.resetPhysicalSize();

      // Test selecting a time window option from the aligned Time Window bottom sheet
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(const MaterialApp(home: SchedulePickupPage()));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('1:00 PM - 4:00 PM'));
      await tester.tap(find.text('1:00 PM - 4:00 PM'));
      await tester.pumpAndSettle();

      expect(find.text('Select pickup time window'), findsOneWidget);
      expect(find.text('8:00 AM - 11:00 AM'), findsOneWidget);
      expect(find.text('4:00 PM - 7:00 PM'), findsOneWidget);

      await tester.tap(find.text('8:00 AM - 11:00 AM'));
      await tester.pumpAndSettle();

      expect(find.text('Select pickup time window'), findsNothing);
      expect(find.textContaining('8:00 AM'), findsOneWidget);
    });
  });
}
