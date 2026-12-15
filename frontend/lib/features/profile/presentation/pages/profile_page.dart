import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../components/customer_bottom_nav.dart';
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
    final name = user?.displayName ?? '-';
    final email = user?.email ?? '-';
    final phone = user?.phoneNumber ?? '-';
    final role = user?.role ?? '-';
    final zone = user?.zoneOrOrganization;

    return Scaffold(
      backgroundColor: const Color(0xFFF9FBFA),
      bottomNavigationBar: (user?.role == AppStrings.roleKebeleCollector || user?.role == AppStrings.roleCommunityCollector) ? null : const CustomerBottomNav(currentIndex: 3),
      body: SingleChildScrollView(
        child: Column(children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.only(top: 48, bottom: 28, left: 20, right: 20),
            decoration: const BoxDecoration(color: AppColors.primary, borderRadius: BorderRadius.only(bottomLeft: Radius.circular(32), bottomRight: Radius.circular(32))),
            child: Column(children: [
              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                IconButton(icon: const Icon(Icons.chevron_left, color: Colors.white, size: 28), onPressed: () {
                  if (Navigator.canPop(context)) { Navigator.pop(context); } else { Navigator.pushReplacementNamed(context, user != null ? AppRouter.homeRouteForRole(user.role) : '/login'); }
                }),
                const Text('Profile', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700)),
                IconButton(icon: const Icon(Icons.edit, color: Colors.white, size: 22), onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const EditProfilePage()))),
              ]),
              const SizedBox(height: 12),
              CircleAvatar(radius: 46, backgroundColor: const Color(0xFFC8E6C9), child: Text((name.isNotEmpty && name != '-') ? name[0].toUpperCase() : 'U', style: const TextStyle(fontSize: 34, color: AppColors.greenText, fontWeight: FontWeight.bold))),
              const SizedBox(height: 12),
              Text(name, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
              const SizedBox(height: 2),
              Text(email, style: TextStyle(color: Colors.white.withValues(alpha: 0.9), fontSize: 13)),
            ]),
          ),
          Padding(
            padding: const EdgeInsets.all(20),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              _card([
                _row('Role', role),
                const Divider(height: 1),
                _row('Phone', phone),
                if (zone != null && zone.isNotEmpty) ...[const Divider(height: 1), _row('Zone / Org', zone)],
                const Divider(height: 1),
                _row('Backend', 'Connected (Day 2 integrated)'),
              ]),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity, height: 48,
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(backgroundColor: Colors.white, side: const BorderSide(color: Color(0xFFFFCDD2)), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24))),
                  onPressed: () async { await auth.signOut(); if (context.mounted) Navigator.pushReplacementNamed(context, '/login'); },
                  icon: const Icon(Icons.logout, color: Color(0xFFEF4444), size: 18),
                  label: const Text('Logout', style: TextStyle(color: Color(0xFFEF4444), fontWeight: FontWeight.w700)),
                ),
              ),
            ]),
          ),
        ]),
      ),
    );
  }

  static Widget _card(List<Widget> children) => Container(decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: const Color(0xFFF1F5F9))), child: Column(children: children));
  static Widget _row(String label, String value) => Padding(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14), child: Row(children: [SizedBox(width: 90, child: Text(label, style: const TextStyle(color: Color(0xFF64748B), fontSize: 13))), Expanded(child: Text(value, style: const TextStyle(color: Color(0xFF1E293B), fontSize: 14, fontWeight: FontWeight.w600)))]));
}
