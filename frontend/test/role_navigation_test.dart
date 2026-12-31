import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:recycle_x/components/role_bottom_nav.dart';
import 'package:recycle_x/core/constants/app_strings.dart';
import 'package:recycle_x/core/network/api_client.dart';
import 'package:recycle_x/core/routing/app_router.dart';
import 'package:recycle_x/features/auth/models/user_model.dart';
import 'package:recycle_x/features/auth/providers/auth_provider.dart';
import 'package:recycle_x/features/auth/presentation/pages/login_page.dart';
import 'package:recycle_x/features/profile/presentation/pages/profile_page.dart';

MockClient _createMockBackend({
  required String role,
  String fullName = 'Test User',
  String email = 'user@recyclex.test',
}) {
  final userPayload = {
    'id': 'user-1',
    'email': email,
    'role': role,
    'fullName': fullName,
    'phoneNumber': '+251911223344',
    'status': 'ACTIVE',
    'zoneOrSubcity': 'Bole',
    if (role == AppStrings.roleCompany) 'companyName': 'Addis Green Recycling PLC',
    if (role == AppStrings.roleCompany) 'registrationNumber': 'REG-1001',
  };

  final samplePickup = {
    '_id': 'pickup-1',
    'type': 'SCHEDULED',
    'categories': ['plastic'],
    'estimatedWeightKg': 14.5,
    'scheduledDate': '2026-12-10T10:00:00.000Z',
    'address': {
      'street': 'Bole Medhanialem Ave',
      'subcity': 'Bole',
      'kebele': '03',
    },
    'status': 'ASSIGNED',
    'createdAt': '2026-12-10T10:00:00.000Z',
  };

  return MockClient((request) async {
    final path = request.url.path;
    if (path.endsWith('/auth/login')) {
      return http.Response(
        jsonEncode({
          'success': true,
          'data': {
            'user': userPayload,
            'tokens': {
              'accessToken': 'access-$role',
              'refreshToken': 'refresh-$role',
            },
          },
        }),
        200,
      );
    }
    if (path.endsWith('/auth/me')) {
      return http.Response(jsonEncode({'success': true, 'data': userPayload}), 200);
    }
    if (path.endsWith('/auth/logout')) {
      return http.Response('', 204);
    }
    if (path.endsWith('/company/profile')) {
      return http.Response(
        jsonEncode({
          'success': true,
          'data': {
            'companyName': 'Addis Green Recycling PLC',
            'status': 'ACTIVE',
            'zoneOrSubcity': 'Bole',
            'registrationNumber': 'REG-1001',
          },
        }),
        200,
      );
    }
    if (path.endsWith('/notifications/preferences')) {
      return http.Response(
        jsonEncode({
          'success': true,
          'data': {
            'pickupNotifications': true,
            'promotionalNotifications': false,
          },
        }),
        200,
      );
    }
    if (path.contains('/collections') || path.contains('/company/collections')) {
      return http.Response(
        jsonEncode({
          'success': true,
          'data': [samplePickup],
        }),
        200,
      );
    }
    return http.Response(jsonEncode({'success': true, 'data': []}), 200);
  });
}

Future<void> _pumpWithAuth(
  WidgetTester tester, {
  required AuthProvider auth,
  required Widget home,
}) async {
  await tester.pumpWidget(
    ChangeNotifierProvider<AuthProvider>.value(
      value: auth,
      child: MaterialApp(
        onGenerateRoute: AppRouter.generateRoute,
        home: home,
      ),
    ),
  );
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 100));
  await tester.pumpAndSettle();
}

void main() {
  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
  });

  tearDown(() {
    ApiClient.httpClient = http.Client();
    ApiClient.clearTokens();
  });

  group('Role-based authentication and routing', () {
    test('AuthProvider never defaults userRole to customer and clears state on signOut', () async {
      final auth = AuthProvider();
      expect(auth.userRole, isNull);
      expect(auth.isAuthenticated, isFalse);

      ApiClient.httpClient = _createMockBackend(
        role: AppStrings.roleKebeleCollector,
        fullName: 'Kebele Officer',
      );
      final ok = await auth.signInWithEmail(
        email: 'kebele@recyclex.test',
        password: 'Password123!@#',
      );
      expect(ok, isTrue);
      expect(auth.userRole, AppStrings.roleKebeleCollector);
      expect(auth.isAuthenticated, isTrue);
      expect(AppRouter.homeRouteForRole(auth.userRole), Routes.kebeleCollectorHome);

      await auth.signOut();
      expect(auth.userRole, isNull);
      expect(auth.appUser, isNull);
      expect(auth.isAuthenticated, isFalse);
    });

    test('Switching users between roles does not leak previous role state', () async {
      final auth = AuthProvider();
      ApiClient.httpClient = _createMockBackend(
        role: AppStrings.roleCustomer,
        fullName: 'Customer One',
      );
      await auth.signInWithEmail(email: 'c@recyclex.test', password: 'Password123!@#');
      expect(auth.userRole, AppStrings.roleCustomer);

      await auth.signOut();
      ApiClient.httpClient = _createMockBackend(
        role: AppStrings.roleCompany,
        fullName: 'Company Rep',
      );
      await auth.signInWithEmail(email: 'co@recyclex.test', password: 'Password123!@#');
      expect(auth.userRole, AppStrings.roleCompany);
      expect(AppRouter.homeRouteForRole(auth.userRole), Routes.companyHome);
    });

    test('Admin login in Flutter is safely rejected with web portal notice', () async {
      final auth = AuthProvider();
      ApiClient.httpClient = _createMockBackend(
        role: AppStrings.roleAdmin,
        fullName: 'System Admin',
      );
      final ok = await auth.signInWithEmail(
        email: 'admin@recyclex.test',
        password: 'Password123!@#',
      );
      expect(ok, isFalse);
      expect(auth.userRole, isNull);
      expect(auth.error, contains('Admin Web Portal'));
    });
  });

  group('Login navigation by role with real API payloads', () {
    for (final spec in [
      (
        role: AppStrings.roleCustomer,
        name: 'Customer Sara',
        expectedHeading: 'Recycle smarter,\nrequest a pickup',
        unexpectedHeading: 'Kebele Collector',
      ),
      (
        role: AppStrings.roleKebeleCollector,
        name: 'Kebele Tadesse',
        expectedHeading: 'Kebele Collector',
        unexpectedHeading: 'Welcome back',
      ),
      (
        role: AppStrings.roleCommunityCollector,
        name: 'Community Coop',
        expectedHeading: 'Community Collector',
        unexpectedHeading: 'Kebele Collector',
      ),
      (
        role: AppStrings.roleCompany,
        name: 'Addis Green Recycling PLC',
        expectedHeading: 'Company Dashboard',
        unexpectedHeading: 'Kebele Collector',
      ),
    ]) {
      testWidgets('Login with ${spec.role} lands on ${spec.expectedHeading} without Wallet',
          (tester) async {
        ApiClient.httpClient = _createMockBackend(
          role: spec.role,
          fullName: spec.name,
        );
        final auth = AuthProvider();
        await _pumpWithAuth(tester, auth: auth, home: const LoginPage());

        final fields = find.byType(TextFormField);
        await tester.enterText(fields.at(0), 'user@recyclex.test');
        await tester.enterText(fields.at(1), 'Password123!@#');
        await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        await tester.pumpAndSettle();

        expect(find.text(spec.expectedHeading), findsOneWidget);
        expect(find.textContaining(spec.unexpectedHeading), findsNothing);
        expect(find.textContaining('Bole Medhanialem Ave'), findsWidgets);
        expect(find.text('Wallet'), findsNothing);
        expect(find.textContaining('EcoCoin'), findsNothing);
      });
    }
  });

  group('Bottom navbar role preservation and destinations', () {
    testWidgets('Each role navbar has distinct destinations and Home from Profile stays on own role',
        (tester) async {
      final roleSpecs = [
        (
          role: AppStrings.roleCustomer,
          expectedTabs: [
            AppStrings.navHome,
            AppStrings.navPickups,
            AppStrings.navHistory,
            AppStrings.navAlerts,
            AppStrings.navProfile,
          ],
          homeTab: AppStrings.navHome,
          homeText: 'Recycle smarter,\nrequest a pickup',
        ),
        (
          role: AppStrings.roleKebeleCollector,
          expectedTabs: [AppStrings.navHome, AppStrings.navAssignments, AppStrings.navProfile],
          homeTab: AppStrings.navHome,
          homeText: 'Kebele Collector',
        ),
        (
          role: AppStrings.roleCommunityCollector,
          expectedTabs: [AppStrings.navHome, AppStrings.navAssignments, AppStrings.navProfile],
          homeTab: AppStrings.navHome,
          homeText: 'Community Collector',
        ),
        (
          role: AppStrings.roleCompany,
          expectedTabs: [AppStrings.navDashboard, AppStrings.navCollections, AppStrings.navProfile],
          homeTab: AppStrings.navDashboard,
          homeText: 'Company Dashboard',
        ),
      ];

      for (final spec in roleSpecs) {
        ApiClient.httpClient = _createMockBackend(role: spec.role);
        ApiClient.setTokens(accessToken: 'tok-${spec.role}', refreshToken: 'ref-${spec.role}');
        final auth = AuthProvider(
          initialUser: UserModel(
            uid: 'u-${spec.role}',
            email: '${spec.role}@recyclex.test',
            role: spec.role,
            displayName: 'Role Tester',
            companyName: 'Addis Green Recycling PLC',
            status: 'ACTIVE',
          ),
        );

        await _pumpWithAuth(tester, auth: auth, home: const ProfilePage());

        expect(find.byType(RoleBottomNav), findsOneWidget);
        for (final label in spec.expectedTabs) {
          expect(find.text(label), findsWidgets);
        }
        expect(find.text('Wallet'), findsNothing);
        expect(find.text('EcoCoins'), findsNothing);

        await tester.tap(find.text(spec.homeTab).last);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        await tester.pumpAndSettle();

        expect(find.text(spec.homeText), findsOneWidget);
      }
    });
  });
}
