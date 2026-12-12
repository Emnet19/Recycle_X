import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../components/customer_bottom_nav.dart';
import '../../../auth/providers/auth_provider.dart';

class CustomerHomePage extends StatelessWidget {
  const CustomerHomePage({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final name = auth.appUser?.displayName ?? 'Recycler';
    final role = auth.appUser?.role ?? 'customer';

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('RecycleX', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.greenText)),
          Text('Hello, $name', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        ]),
        actions: [IconButton(icon: const Icon(Icons.person_outline, color: AppColors.greenText), onPressed: () => Navigator.pushNamed(context, '/profile'))],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            width: double.infinity, padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(gradient: LinearGradient(colors: [AppColors.primary, AppColors.primary.withBlue(70)], begin: Alignment.topLeft, end: Alignment.bottomRight), borderRadius: BorderRadius.circular(20)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Signed in (Day 1 Backend)', style: TextStyle(color: Colors.white70, fontSize: 13)),
              const SizedBox(height: 6),
              Text(name, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
              const SizedBox(height: 4),
              Text(role, style: const TextStyle(color: Colors.white70, fontSize: 12)),
            ]),
          ),
          const SizedBox(height: 20),
          const Text('Day 1 Integration Status', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
          const SizedBox(height: 10),
          _statusCard('Auth (register/login/me/logout)', true),
          _statusCard('Profile (view/update)', true),
          _statusCard('Collections / wallet / company APIs', false, note: 'Not mounted in Day 1 backend'),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity, height: 48,
            child: ElevatedButton(
              onPressed: () => Navigator.pushNamed(context, '/profile'),
              style: ElevatedButton.styleFrom(backgroundColor: AppColors.buttonGreen, foregroundColor: AppColors.buttonText, elevation: 0, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
              child: const Text('Open Profile', style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.buttonText)),
            ),
          ),
        ]),
      ),
      bottomNavigationBar: const CustomerBottomNav(currentIndex: 0),
    );
  }

  static Widget _statusCard(String title, bool ok, {String? note}) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.border)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(ok ? Icons.check_circle : Icons.hourglass_bottom, color: ok ? AppColors.greenText : Colors.orange, size: 20),
        const SizedBox(width: 10),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title, style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.textPrimary)), if (note != null) Text(note, style: const TextStyle(fontSize: 12, color: AppColors.textSecondary))])),
      ]),
    );
  }
}
