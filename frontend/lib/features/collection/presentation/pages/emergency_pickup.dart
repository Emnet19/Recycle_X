import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';

class EmergencyPickupPage extends StatelessWidget {
  const EmergencyPickupPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(backgroundColor: AppColors.surface, elevation: 0, iconTheme: const IconThemeData(color: AppColors.greenText), title: const Text('Emergency Pickup', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.w800))),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.border)),
          child: const Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Use Schedule Pickup', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
            SizedBox(height: 8),
            Text('Emergency pickup is supported by the Day 2 backend as a pickup type. Create it from the Schedule Pickup screen by selecting "Emergency".', style: TextStyle(color: AppColors.textSecondary, height: 1.4)),
          ]),
        ),
      ),
    );
  }
}
