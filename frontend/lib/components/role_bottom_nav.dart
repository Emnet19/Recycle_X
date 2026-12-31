import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/app_colors.dart';
import '../core/constants/app_strings.dart';
import '../core/network/api_logger.dart';
import '../core/routing/app_router.dart';
import '../features/auth/providers/auth_provider.dart';

/// Role-aware bottom navigation bar shared across all four Flutter roles.
/// Each role receives only the destinations supported by its workspace.
class RoleBottomNav extends StatelessWidget {
  final int currentIndex;
  final String? roleOverride;

  const RoleBottomNav({
    super.key,
    required this.currentIndex,
    this.roleOverride,
  });

  @override
  Widget build(BuildContext context) {
    final role = roleOverride ?? context.watch<AuthProvider>().userRole;
    if (role == null || !AppStrings.flutterSupportedRoles.contains(role)) {
      return const SizedBox.shrink();
    }

    final tabs = _tabsForRole(role);
    final safeIndex = currentIndex.clamp(0, tabs.length - 1);
    final accent = _accentForRole(role);

    return SafeArea(
      top: false,
      child: Container(
        decoration: const BoxDecoration(
          color: AppColors.surface,
          border: Border(top: BorderSide(color: AppColors.border, width: 1)),
        ),
        child: BottomNavigationBar(
          currentIndex: safeIndex,
          type: BottomNavigationBarType.fixed,
          backgroundColor: AppColors.surface,
          selectedItemColor: accent,
          unselectedItemColor: AppColors.textMuted,
          selectedLabelStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
          unselectedLabelStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w500),
          elevation: 0,
          onTap: (index) {
            if (index == safeIndex) {
              if (Navigator.canPop(context)) {
                Navigator.pop(context);
              }
              return;
            }
            ApiLogger.navigation('Role $role navigating to ${tabs[index].route}.');
            Navigator.pushNamedAndRemoveUntil(context, tabs[index].route, (route) => false);
          },
          items: tabs
              .map(
                (tab) => BottomNavigationBarItem(
                  icon: Icon(tab.icon, size: 22),
                  activeIcon: Icon(tab.activeIcon, size: 23),
                  label: tab.label,
                ),
              )
              .toList(),
        ),
      ),
    );
  }

  static Color _accentForRole(String role) {
    switch (role) {
      case AppStrings.roleKebeleCollector:
        return AppColors.kebeleCollectorRole;
      case AppStrings.roleCommunityCollector:
        return AppColors.communityCollectorRole;
      case AppStrings.roleCompany:
        return AppColors.companyRole;
      case AppStrings.roleCustomer:
      default:
        return AppColors.primary;
    }
  }

  static List<_NavTab> _tabsForRole(String role) {
    switch (role) {
      case AppStrings.roleKebeleCollector:
        return const [
          _NavTab(
            label: AppStrings.navHome,
            icon: Icons.home_outlined,
            activeIcon: Icons.home_rounded,
            route: Routes.kebeleCollectorHome,
          ),
          _NavTab(
            label: AppStrings.navAssignments,
            icon: Icons.assignment_outlined,
            activeIcon: Icons.assignment_rounded,
            route: Routes.collectorAssignments,
          ),
          _NavTab(
            label: AppStrings.navProfile,
            icon: Icons.person_outline,
            activeIcon: Icons.person_rounded,
            route: Routes.profile,
          ),
        ];

      case AppStrings.roleCommunityCollector:
        return const [
          _NavTab(
            label: AppStrings.navHome,
            icon: Icons.home_outlined,
            activeIcon: Icons.home_rounded,
            route: Routes.communityCollectorHome,
          ),
          _NavTab(
            label: AppStrings.navAssignments,
            icon: Icons.assignment_outlined,
            activeIcon: Icons.assignment_rounded,
            route: Routes.collectorAssignments,
          ),
          _NavTab(
            label: AppStrings.navProfile,
            icon: Icons.person_outline,
            activeIcon: Icons.person_rounded,
            route: Routes.profile,
          ),
        ];

      case AppStrings.roleCompany:
        return const [
          _NavTab(
            label: AppStrings.navDashboard,
            icon: Icons.dashboard_outlined,
            activeIcon: Icons.dashboard_rounded,
            route: Routes.companyHome,
          ),
          _NavTab(
            label: AppStrings.navCollections,
            icon: Icons.inventory_2_outlined,
            activeIcon: Icons.inventory_2_rounded,
            route: Routes.companyCollections,
          ),
          _NavTab(
            label: AppStrings.navProfile,
            icon: Icons.business_outlined,
            activeIcon: Icons.business_rounded,
            route: Routes.profile,
          ),
        ];

      case AppStrings.roleCustomer:
      default:
        return const [
          _NavTab(
            label: AppStrings.navHome,
            icon: Icons.home_outlined,
            activeIcon: Icons.home_rounded,
            route: Routes.customerHome,
          ),
          _NavTab(
            label: AppStrings.navPickups,
            icon: Icons.local_shipping_outlined,
            activeIcon: Icons.local_shipping_rounded,
            route: Routes.myPickups,
          ),
          _NavTab(
            label: AppStrings.navHistory,
            icon: Icons.history_rounded,
            activeIcon: Icons.history_rounded,
            route: Routes.pickupHistory,
          ),
          _NavTab(
            label: AppStrings.navAlerts,
            icon: Icons.notifications_none_rounded,
            activeIcon: Icons.notifications_rounded,
            route: Routes.notifications,
          ),
          _NavTab(
            label: AppStrings.navProfile,
            icon: Icons.person_outline,
            activeIcon: Icons.person_rounded,
            route: Routes.profile,
          ),
        ];
    }
  }
}

class _NavTab {
  final String label;
  final IconData icon;
  final IconData activeIcon;
  final String route;

  const _NavTab({
    required this.label,
    required this.icon,
    required this.activeIcon,
    required this.route,
  });
}
