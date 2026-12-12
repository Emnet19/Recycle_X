import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';

class EcoWalletPage extends StatelessWidget {
  const EcoWalletPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(backgroundColor: AppColors.background, elevation: 0, iconTheme: const IconThemeData(color: AppColors.greenText), title: const Text('EcoWallet', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.bold))),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.border)),
          child: const Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Wallet not available in Day 1 backend', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
            SizedBox(height: 8),
            Text('Day 1 backend integration covers authentication and profile only. Wallet/transactions endpoints are not mounted yet, so no mock balance is shown.', style: TextStyle(color: AppColors.textSecondary, height: 1.4)),
          ]),
        ),
      ),
    );
  }
}
