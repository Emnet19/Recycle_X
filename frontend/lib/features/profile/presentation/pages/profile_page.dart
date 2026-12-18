import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/presentation/pages/edit_profile.dart';

class ProfilePage extends StatelessWidget {
  const ProfilePage({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.appUser;
    final name = user?.displayName?.trim().isNotEmpty == true ? user!.displayName! : 'User';
    final email = user?.email ?? '-';
    final phone = user?.phoneNumber ?? '-';
    final role = user?.role ?? '-';
    final status = user?.status ?? 'ACTIVE';
    final zone = user?.zoneOrSubcity;
    final companyName = user?.companyName;
    final regNumber = user?.registrationNumber;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Profile'),
        actions: [
          IconButton(
            tooltip: 'Edit Profile',
            onPressed: () async {
              await Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const EditProfilePage()),
              );
            },
            icon: const Icon(Icons.edit_outlined, color: AppColors.textSecondary),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => auth.refreshProfile(),
        child: ListView(
          padding: responsivePagePadding(context),
          children: [
            SectionCard(
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 28,
                    backgroundColor: AppColors.primaryTint,
                    child: Text(
                      name.isNotEmpty ? name[0].toUpperCase() : 'U',
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          name,
                          style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          email,
                          style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: [
                            StatusBadge(label: _roleLabel(role), colorOverride: AppColors.primary),
                            StatusBadge(label: status),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            SectionCard(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  _infoRow('Account Role', _roleLabel(role)),
                  const Divider(),
                  _infoRow('Phone Number', phone),
                  if (zone != null && zone.isNotEmpty) ...[
                    const Divider(),
                    _infoRow(
                      role == AppStrings.roleCompany ? 'Operating Zone' : 'Service Area / Subcity',
                      zone,
                    ),
                  ],
                  if (companyName != null && companyName.isNotEmpty) ...[
                    const Divider(),
                    _infoRow('Company Name', companyName),
                  ],
                  if (regNumber != null && regNumber.isNotEmpty) ...[
                    const Divider(),
                    _infoRow('Registration No.', regNumber),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const EditProfilePage()),
                ),
                icon: const Icon(Icons.edit_outlined, size: 18),
                label: const Text('Edit Profile Details'),
              ),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () async {
                  final confirm = await showConfirmDialog(
                    context,
                    title: 'Sign Out',
                    message: 'Are you sure you want to end your current session?',
                    confirmLabel: 'Sign Out',
                    destructive: true,
                  );
                  if (!confirm || !context.mounted) return;
                  await auth.signOut();
                  if (context.mounted) {
                    Navigator.pushNamedAndRemoveUntil(context, Routes.login, (_) => false);
                  }
                },
                icon: const Icon(Icons.logout_rounded, size: 18, color: AppColors.error),
                label: const Text('Sign Out', style: TextStyle(color: AppColors.error)),
                style: OutlinedButton.styleFrom(
                  side: BorderSide(color: AppColors.error.withValues(alpha: 0.4)),
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 2),
    );
  }

  static String _roleLabel(String role) {
    switch (role) {
      case AppStrings.roleCustomer:
        return 'Customer';
      case AppStrings.roleKebeleCollector:
        return 'Kebele Collector';
      case AppStrings.roleCommunityCollector:
        return 'Community Collector';
      case AppStrings.roleCompany:
        return 'Company';
      default:
        return role.replaceAll('_', ' ');
    }
  }

  static Widget _infoRow(String label, String value) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final labelWidget = Text(
          label,
          style: const TextStyle(fontSize: 13, color: AppColors.textMuted),
        );
        final valueWidget = Text(
          value,
          style: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: AppColors.textPrimary,
          ),
        );
        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: constraints.maxWidth < 340
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [labelWidget, const SizedBox(height: 4), valueWidget],
                )
              : Row(
                  children: [SizedBox(width: 130, child: labelWidget), Expanded(child: valueWidget)],
                ),
        );
      },
    );
  }
}
