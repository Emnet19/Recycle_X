import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../auth/providers/auth_provider.dart';

class CommunityCollectorHomePage extends StatelessWidget {
  const CommunityCollectorHomePage({super.key});
  @override
  Widget build(BuildContext context) {
    final name = context.watch<AuthProvider>().appUser?.displayName ?? 'Collector';
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(backgroundColor: AppColors.surface, elevation: 0, title: const Text('Community Collector', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.bold))),
      body: Padding(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Welcome, $name', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
        const SizedBox(height: 12),
        Container(width: double.infinity, padding: const EdgeInsets.all(16), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: AppColors.border)),
          child: const Text('Day 1 backend integration is active for auth/profile only. Community collection APIs are not mounted yet, so no mock data is shown.', style: TextStyle(color: AppColors.textSecondary, height: 1.4))),
        const SizedBox(height: 16),
        ElevatedButton(onPressed: () => Navigator.pushNamed(context, '/profile'), style: ElevatedButton.styleFrom(backgroundColor: AppColors.buttonGreen, foregroundColor: AppColors.buttonText, elevation: 0), child: const Text('Open Profile', style: TextStyle(fontWeight: FontWeight.w700))),
      ])),
    );
  }
}
