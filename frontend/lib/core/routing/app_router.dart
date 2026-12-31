import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../constants/app_strings.dart';
import '../../features/auth/providers/auth_provider.dart';
import '../../features/auth/presentation/pages/splash_screen.dart';
import '../../features/auth/presentation/pages/onboarding_page.dart';
import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/register_page.dart';
import '../../features/auth/presentation/pages/forgot_password_page.dart';
import '../../features/auth/presentation/pages/reset_password_page.dart';
import '../../features/customer/presentation/pages/customer_home_page.dart';
import '../../features/customer/presentation/pages/map_page.dart';
import '../../features/collector/presentation/pages/kebele_collector_home_page.dart';
import '../../features/collector/presentation/pages/community_collector_home_page.dart';
import '../../features/collector/presentation/pages/collector_assignments_page.dart';
import '../../features/company/presentation/pages/company_home_page.dart';
import '../../features/company/presentation/pages/company_collections_page.dart';
import '../../features/collection/presentation/pages/schedule_pickup_page.dart';
import '../../features/collection/presentation/pages/my_pickups_page.dart';
import '../../features/collection/presentation/pages/pickup_tracking_page.dart';
import '../../features/collection/presentation/pages/pickup_history_page.dart';
import '../../features/collection/presentation/pages/edit_profile.dart';
import '../../features/collection/presentation/pages/emergency_pickup.dart';
import '../../features/collection/models/pickup_model.dart';
import '../../features/profile/presentation/pages/profile_page.dart';
import '../../features/collection/presentation/pages/notifications_page.dart';
import '../network/api_logger.dart';

/// Named route constants across the four supported Flutter roles.
class Routes {
  Routes._();

  static const String splash = '/';
  static const String onboarding = '/onboarding';
  static const String login = '/login';
  static const String register = '/register';
  static const String forgotPassword = '/forgot-password';
  static const String resetPassword = '/reset-password';
  static const String unsupportedRole = '/unsupported-role';

  // Customer
  static const String customerHome = '/customer/home';
  static const String myPickups = '/customer/pickups';
  static const String pickupHistory = '/customer/history';
  static const String pickupTracking = '/customer/pickup-tracking';
  static const String schedulePick = '/schedule-pickup';
  static const String emergencyPickup = '/emergency-pickup';
  static const String map = '/map';

  // Collectors
  static const String kebeleCollectorHome = '/kebele-collector/home';
  static const String communityCollectorHome = '/community-collector/home';
  static const String collectorHome = '/collector/home';
  static const String collectorAssignments = '/collector/assignments';

  // Company
  static const String companyHome = '/company/home';
  static const String companyCollections = '/company/collections';

  // Shared
  static const String profile = '/profile';
  static const String editProfile = '/profile/edit';
  static const String notifications = '/notifications';
}

/// Central role-safe router.
///
/// Enforces that each authenticated user can only open routes belonging to their
/// backend role and never falls back to Customer for Collectors, Companies, or Admins.
class AppRouter {
  AppRouter._();

  static Route<dynamic> generateRoute(RouteSettings settings) {
    final uri = Uri.tryParse(settings.name ?? '');
    final routeName = uri?.path ?? settings.name;

    switch (routeName) {
      case Routes.splash:
        return _build(const SplashScreen());

      case Routes.onboarding:
        return _build(const OnboardingPage());

      case Routes.login:
        return _build(const LoginPage());

      case Routes.register:
        return _build(const RegisterPage());

      case Routes.forgotPassword:
        return _build(const ForgotPasswordPage());

      case Routes.resetPassword:
        final token = uri?.queryParameters['token'] ??
            (settings.arguments is String ? settings.arguments as String : null);
        return _build(ResetPasswordPage(initialToken: token));

      case Routes.unsupportedRole:
        final roleArg = settings.arguments is String ? settings.arguments as String : null;
        return _build(_UnsupportedRolePage(role: roleArg));

      // Customer routes
      case Routes.customerHome:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCustomer],
            child: CustomerHomePage(),
          ),
        );

      case Routes.myPickups:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCustomer],
            child: MyPickupsPage(),
          ),
        );

      case Routes.pickupHistory:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCustomer],
            child: PickupHistoryPage(),
          ),
        );

      case Routes.pickupTracking:
        final arg = settings.arguments;
        final initialPickup = arg is PickupModel ? arg : null;
        final pickupId = arg is String ? arg : initialPickup?.id;
        return _build(
          _RoleGuard(
            allowedRoles: const [AppStrings.roleCustomer],
            child: PickupTrackingPage(
              initialPickup: initialPickup,
              pickupId: pickupId,
            ),
          ),
        );

      case Routes.schedulePick:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCustomer],
            child: SchedulePickupPage(),
          ),
        );

      case Routes.emergencyPickup:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCustomer],
            child: EmergencyPickupPage(),
          ),
        );

      case Routes.map:
        final args = settings.arguments;
        final location = args is LatLng ? args : const LatLng(9.03, 38.74);
        return _build(
          _RoleGuard(
            allowedRoles: const [AppStrings.roleCustomer],
            child: MapPage(userLocation: location),
          ),
        );

      // Collector routes
      case Routes.kebeleCollectorHome:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleKebeleCollector],
            child: KebeleCollectorHomePage(),
          ),
        );

      case Routes.collectorHome:
        return _build(
          const _RoleGuard(
            allowedRoles: [
              AppStrings.roleKebeleCollector,
              AppStrings.roleCommunityCollector,
            ],
            child: _CollectorHomeForRole(),
          ),
        );

      case Routes.communityCollectorHome:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCommunityCollector],
            child: CommunityCollectorHomePage(),
          ),
        );

      case Routes.collectorAssignments:
        return _build(
          const _RoleGuard(
            allowedRoles: [
              AppStrings.roleKebeleCollector,
              AppStrings.roleCommunityCollector,
            ],
            child: CollectorAssignmentsPage(),
          ),
        );

      // Company routes
      case Routes.companyHome:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCompany],
            child: CompanyHomePage(),
          ),
        );

      case Routes.companyCollections:
        return _build(
          const _RoleGuard(
            allowedRoles: [AppStrings.roleCompany],
            child: CompanyCollectionsPage(),
          ),
        );

      // Shared profile (all 4 supported mobile roles)
      case Routes.profile:
        return _build(
          const _RoleGuard(
            allowedRoles: [
              AppStrings.roleCustomer,
              AppStrings.roleKebeleCollector,
              AppStrings.roleCommunityCollector,
              AppStrings.roleCompany,
            ],
            child: ProfilePage(),
          ),
        );

      case Routes.editProfile:
        return _build(
          const _RoleGuard(
            allowedRoles: [
              AppStrings.roleCustomer,
              AppStrings.roleKebeleCollector,
              AppStrings.roleCommunityCollector,
              AppStrings.roleCompany,
            ],
            child: EditProfilePage(),
          ),
        );

      case Routes.notifications:
        return _build(
          const _RoleGuard(
            allowedRoles: [
              AppStrings.roleCustomer,
              AppStrings.roleKebeleCollector,
              AppStrings.roleCommunityCollector,
              AppStrings.roleCompany,
            ],
            child: NotificationsPage(),
          ),
        );

      default:
        return _build(_NotFoundPage(routeName: settings.name ?? '?'));
    }
  }

  /// Resolves the home dashboard strictly from the authenticated user's role.
  /// Never defaults unknown/admin roles to Customer.
  static String homeRouteForRole(String? role) {
    ApiLogger.navigation('Resolving home route for role ${role ?? '<none>'}.');
    switch (role) {
      case AppStrings.roleCustomer:
        return Routes.customerHome;
      case AppStrings.roleKebeleCollector:
        return Routes.kebeleCollectorHome;
      case AppStrings.roleCommunityCollector:
        return Routes.communityCollectorHome;
      case AppStrings.roleCompany:
        return Routes.companyHome;
      default:
        return Routes.unsupportedRole;
    }
  }

  static PageRoute _build(Widget page) {
    return MaterialPageRoute(builder: (_) => page);
  }
}

/// Prevents role cross-navigation inside the client UI. If a logged-in user
/// attempts to access a route belonging to another role, renders their own
/// role-appropriate dashboard (or Login if unauthenticated).
class _RoleGuard extends StatelessWidget {
  final List<String> allowedRoles;
  final Widget child;

  const _RoleGuard({required this.allowedRoles, required this.child});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final role = auth.userRole;
    ApiLogger.navigation('Route guard checked ${allowedRoles.join(', ')} for role ${role ?? '<none>'}.');

    if (role == null) {
      return const OnboardingPage();
    }

    if (allowedRoles.contains(role)) {
      return child;
    }

    if (!AppStrings.flutterSupportedRoles.contains(role)) {
      return _UnsupportedRolePage(role: role);
    }

    switch (role) {
      case AppStrings.roleKebeleCollector:
        return const KebeleCollectorHomePage();
      case AppStrings.roleCommunityCollector:
        return const CommunityCollectorHomePage();
      case AppStrings.roleCompany:
        return const CompanyHomePage();
      case AppStrings.roleCustomer:
        return const CustomerHomePage();
      default:
        return _UnsupportedRolePage(role: role);
    }
  }
}

class _CollectorHomeForRole extends StatelessWidget {
  const _CollectorHomeForRole();

  @override
  Widget build(BuildContext context) {
    final role = context.watch<AuthProvider>().userRole;
    return role == AppStrings.roleCommunityCollector
        ? const CommunityCollectorHomePage()
        : const KebeleCollectorHomePage();
  }
}

class _UnsupportedRolePage extends StatelessWidget {
  final String? role;

  const _UnsupportedRolePage({this.role});

  @override
  Widget build(BuildContext context) {
    final message = role == AppStrings.roleAdmin
        ? 'Administrator accounts must use the RecycleX Admin Web Portal instead of the mobile app.'
        : 'This account role is not supported in the mobile application.';

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 380),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.admin_panel_settings_outlined, size: 52, color: Colors.red),
                  const SizedBox(height: 16),
                  const Text(
                    'Portal Access Required',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 8),
                  Text(message, textAlign: TextAlign.center),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () async {
                        await context.read<AuthProvider>().signOut();
                        if (context.mounted) {
                          Navigator.pushNamedAndRemoveUntil(
                            context,
                            Routes.onboarding,
                            (_) => false,
                          );
                        }
                      },
                      child: const Text('Back to Sign In'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NotFoundPage extends StatelessWidget {
  final String routeName;
  const _NotFoundPage({required this.routeName});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Page Not Found')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Route "$routeName" was not found.', textAlign: TextAlign.center),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () {
                  final role = context.read<AuthProvider>().userRole;
                  final target =
                      role == null ? Routes.onboarding : AppRouter.homeRouteForRole(role);
                  Navigator.pushNamedAndRemoveUntil(context, target, (_) => false);
                },
                child: const Text('Go Home'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
