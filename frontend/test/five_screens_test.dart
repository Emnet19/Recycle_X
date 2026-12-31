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
import 'package:recycle_x/features/auth/models/user_model.dart';
import 'package:recycle_x/features/auth/providers/auth_provider.dart';
import 'package:recycle_x/features/collection/presentation/pages/my_pickups_page.dart';
import 'package:recycle_x/features/collection/presentation/pages/pickup_history_page.dart';
import 'package:recycle_x/features/collection/presentation/pages/pickup_tracking_page.dart';
import 'package:recycle_x/features/profile/presentation/pages/profile_page.dart';

void main() {
  final samplePickups = <Map<String, dynamic>>[
    {
      '_id': '67a000000000000000004821',
      'type': 'SCHEDULED',
      'status': 'IN_PROGRESS',
      'categories': ['plastic', 'paper'],
      'estimatedWeightKg': 8,
      'scheduledDate': '2026-12-31T14:30:00.000Z',
      'address': {'street': 'Bole Woreda 03, House 412', 'subcity': 'Bole Sub-city'},
      'assignedCollectorId': {
        '_id': '67a000000000000000002041',
        'fullName': 'Bereket Alemu',
        'phoneNumber': '+251911000111',
        'zoneOrSubcity': 'Bole Sub-city',
      },
      'statusHistory': [
        {
          'status': 'PENDING',
          'changedAt': '2026-12-31T06:14:00.000Z',
          'note': 'Pickup requested by customer.',
        },
        {
          'status': 'ASSIGNED',
          'changedAt': '2026-12-31T07:02:00.000Z',
          'note': 'Assigned to Bereket Alemu',
        },
        {
          'status': 'IN_PROGRESS',
          'changedAt': '2026-12-31T11:00:00.000Z',
          'note': 'En route',
        },
      ],
      'createdAt': '2026-12-31T06:14:00.000Z',
    },
    {
      '_id': '67a000000000000000004912',
      'type': 'SCHEDULED',
      'status': 'PENDING',
      'categories': ['metal'],
      'estimatedWeightKg': 5,
      'scheduledDate': '2027-01-01T09:00:00.000Z',
      'address': {'street': 'Bole Woreda 03', 'subcity': 'Bole Sub-city'},
      'statusHistory': [
        {'status': 'PENDING', 'changedAt': '2026-12-31T08:00:00.000Z'},
      ],
      'createdAt': '2026-12-31T08:00:00.000Z',
    },
    {
      '_id': '67a000000000000000004719',
      'type': 'SCHEDULED',
      'status': 'COMPLETED',
      'categories': ['paper'],
      'estimatedWeightKg': 10,
      'actualWeightKg': 11,
      'scheduledDate': '2026-12-12T10:00:00.000Z',
      'completedAt': '2026-12-12T11:30:00.000Z',
      'address': {'street': 'Bole Woreda 03', 'subcity': 'Bole Sub-city'},
      'assignedCollectorId': {
        '_id': '67a000000000000000002041',
        'fullName': 'Bereket Alemu',
        'phoneNumber': '+251911000111',
      },
      'statusHistory': [
        {'status': 'PENDING', 'changedAt': '2026-12-12T08:00:00.000Z'},
        {'status': 'ASSIGNED', 'changedAt': '2026-12-12T09:00:00.000Z'},
        {'status': 'IN_PROGRESS', 'changedAt': '2026-12-12T10:30:00.000Z'},
        {'status': 'COMPLETED', 'changedAt': '2026-12-12T11:30:00.000Z'},
      ],
    },
    {
      '_id': '67a000000000000000004518',
      'type': 'SCHEDULED',
      'status': 'CANCELLED',
      'categories': ['plastic'],
      'estimatedWeightKg': 4,
      'scheduledDate': '2026-11-26T09:00:00.000Z',
      'address': {'street': 'Bole Woreda 03', 'subcity': 'Bole Sub-city'},
      'statusHistory': [
        {'status': 'PENDING', 'changedAt': '2026-11-26T08:00:00.000Z'},
        {
          'status': 'CANCELLED',
          'changedAt': '2026-11-26T08:20:00.000Z',
          'note': 'Cancelled by customer',
        },
      ],
    },
  ];

  late Map<String, dynamic> userState;
  late bool pickupAlertsPref;

  setUp(() async {
    FlutterSecureStorage.setMockInitialValues({});
    await SessionStorage.clearSession();
    pickupAlertsPref = true;
    userState = {
      'id': 'cust-1',
      'email': 'dawit.m@example.com',
      'role': AppStrings.roleCustomer,
      'status': 'ACTIVE',
      'fullName': 'Dawit Mekonnen',
      'phoneNumber': '+251911234567',
      'zoneOrSubcity': 'Bole Sub-city',
      'isEmailVerified': true,
    };
    ApiClient.setTokens(accessToken: 'tok-cust', refreshToken: 'ref-cust');
  });

  tearDown(() {
    ApiClient.httpClient = http.Client();
    ApiClient.clearTokens();
  });

  MockClient buildMockClient({bool failPickups = false}) {
    return MockClient((request) async {
      final path = request.url.path;
      if (path.endsWith('/users/profile')) {
        if (request.method == 'PATCH') {
          final body = (jsonDecode(request.body) as Map).cast<String, dynamic>();
          userState = {...userState, ...body};
          return http.Response(jsonEncode({'success': true, 'data': userState}), 200);
        }
        return http.Response(jsonEncode({'success': true, 'data': userState}), 200);
      }
      if (path.endsWith('/notifications/preferences')) {
        if (request.method == 'PATCH') {
          final body = (jsonDecode(request.body) as Map).cast<String, dynamic>();
          if (body['pickupNotifications'] is bool) {
            pickupAlertsPref = body['pickupNotifications'] as bool;
          }
        }
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'pickupNotifications': pickupAlertsPref,
              'promotionalNotifications': false,
            },
          }),
          200,
        );
      }
      if (path.endsWith('/collections/my')) {
        if (failPickups) {
          return http.Response(
            jsonEncode({'success': false, 'message': 'Could not load pickups'}),
            500,
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': samplePickups}), 200);
      }
      if (path.contains('/collections/my/')) {
        final id = path.split('/').last;
        final found = samplePickups.firstWhere(
          (p) => p['_id'] == id,
          orElse: () => samplePickups.first,
        );
        return http.Response(jsonEncode({'success': true, 'data': found}), 200);
      }
      if (path.endsWith('/auth/logout')) {
        return http.Response('', 204);
      }
      return http.Response(jsonEncode({'success': true, 'data': []}), 200);
    });
  }

  Future<AuthProvider> pumpPage(WidgetTester tester, Widget home) async {
    final auth = AuthProvider(initialUser: UserModel.fromApi(userState));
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
    return auth;
  }

  testWidgets('Profile displays real stats, toggles preferences, edits profile, and signs out',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    ApiClient.httpClient = buildMockClient();
    final auth = await pumpPage(tester, const ProfilePage());

    expect(find.text('Profile'), findsWidgets);
    expect(find.text('Dawit Mekonnen'), findsOneWidget);
    expect(find.text('Verified'), findsOneWidget);
    expect(find.text('1'), findsOneWidget);
    expect(find.text('11 kg'), findsOneWidget);
    expect(find.text('dawit.m@example.com'), findsOneWidget);

    // Toggle Pickup status alerts preference
    await tester.tap(find.text('Pickup status alerts'));
    await tester.pumpAndSettle();
    expect(pickupAlertsPref, isFalse);

    // Navigate to Edit profile
    await tester.tap(find.text('Edit profile'));
    await tester.pumpAndSettle();

    expect(find.text('Edit profile'), findsOneWidget);
    expect(find.text('Personal & pickup details'), findsOneWidget);

    // Update Full name and Save changes
    final nameField = find.byType(TextFormField).first;
    await tester.enterText(nameField, 'Dawit Tadesse');
    await tester.ensureVisible(find.text('Save changes'));
    await tester.tap(find.text('Save changes'));
    await tester.pumpAndSettle();

    expect(find.text('Dawit Tadesse'), findsOneWidget);

    // Sign out clears session (dismiss SnackBar first so it does not cover Sign out)
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView), const Offset(0, -300));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign out'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(ElevatedButton, 'Sign Out'));
    await tester.pumpAndSettle();

    expect(auth.isAuthenticated, isFalse);
    expect(find.text(AppStrings.onboarding1Title), findsOneWidget);
  });

  testWidgets('My Pickups filters real records by tab and opens Pickup Tracking', (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    ApiClient.httpClient = buildMockClient();
    await pumpPage(tester, const MyPickupsPage());

    expect(find.text('My Pickups'), findsOneWidget);
    expect(find.text('Active (2)'), findsOneWidget);
    expect(find.text('#RX-4821'), findsOneWidget);
    expect(find.text('#RX-4912'), findsOneWidget);

    // Switch to Pending tab
    await tester.ensureVisible(find.text('Pending (1)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Pending (1)'));
    await tester.pumpAndSettle();
    expect(find.text('#RX-4912'), findsOneWidget);
    expect(find.text('#RX-4821'), findsNothing);

    // Switch back to Active and tap Track pickup
    await tester.ensureVisible(find.text('Active (2)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Active (2)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Track pickup'));
    await tester.pumpAndSettle();

    expect(find.text('Pickup Tracking'), findsOneWidget);
    expect(find.text('Status timeline'), findsOneWidget);
    expect(find.text('Request submitted'), findsOneWidget);
    expect(find.text('Kebele collector assigned'), findsOneWidget);
    expect(find.text('En route to pickup address'), findsOneWidget);
    expect(find.text('Collection completed'), findsOneWidget);

    await tester.ensureVisible(find.text('Bereket Alemu'));
    expect(find.text('Bereket Alemu'), findsOneWidget);
    expect(find.text('Call'), findsOneWidget);
  });

  testWidgets('Pickup Tracking handles pending pickup honestly without collector details',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    ApiClient.httpClient = buildMockClient();
    await pumpPage(
      tester,
      const PickupTrackingPage(pickupId: '67a000000000000000004912'),
    );

    expect(find.text('Pickup Tracking'), findsOneWidget);
    expect(find.text('#RX-4912'), findsOneWidget);
    expect(find.text('No collector assigned yet'), findsOneWidget);
    expect(find.text('Call'), findsNothing);
    expect(find.text('Pending handoff'), findsOneWidget);
  });

  testWidgets('Pickup History filters by status and category and shows error retry state',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    ApiClient.httpClient = buildMockClient();
    await pumpPage(tester, const PickupHistoryPage());

    expect(find.text('Pickup History'), findsOneWidget);
    expect(find.text('1 completed'), findsOneWidget);
    expect(find.text('#RX-4719'), findsOneWidget);
    expect(find.text('#RX-4518'), findsOneWidget);

    // Filter by Cancelled status
    await tester.tap(find.text('All statuses'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cancelled').last);
    await tester.pumpAndSettle();

    expect(find.text('#RX-4518'), findsOneWidget);
    expect(find.text('#RX-4719'), findsNothing);

    // Filter by Glass & Metal category -> shows empty state
    await tester.tap(find.text('All categories'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Glass & Metal').last);
    await tester.pumpAndSettle();
    expect(find.text('No matching history'), findsOneWidget);
    expect(find.text('Clear filters'), findsOneWidget);

    // Error state with working retry
    ApiClient.httpClient = buildMockClient(failPickups: true);
    await pumpPage(tester, PickupHistoryPage(key: UniqueKey()));
    expect(find.text('Could not load pickups'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
  });
}
