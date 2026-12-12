import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../components/customer_bottom_nav.dart';

class SchedulePickupPage extends StatelessWidget {
  const SchedulePickupPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Schedule Pickup', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.w700)), backgroundColor: AppColors.surface, elevation: 0, iconTheme: const IconThemeData(color: AppColors.greenText)),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.border)),
          child: const Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Pickup scheduling not available in Day 1 backend', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
            SizedBox(height: 8),
            Text('The Day 1 backend currently exposes auth/users/roles/audit only. Collection endpoints are intentionally unmounted, so this screen does not submit mock pickups.', style: TextStyle(color: AppColors.textSecondary, height: 1.4)),
          ]),
        ),
      ),
      bottomNavigationBar: const CustomerBottomNav(currentIndex: 1),
    );
  }
}
