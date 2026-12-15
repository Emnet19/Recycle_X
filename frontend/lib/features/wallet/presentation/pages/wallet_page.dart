import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../components/customer_bottom_nav.dart';

class WalletPage extends StatelessWidget {
  const WalletPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('My Wallet', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.bold)), backgroundColor: AppColors.surface, foregroundColor: AppColors.greenText, elevation: 0),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.border)),
          child: const Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Wallet not included in Day 2', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
            SizedBox(height: 8),
            Text('EcoCoins, balances, and transactions are intentionally not mounted in the Day 2 backend. This screen stays read-only until the wallet module is implemented.', style: TextStyle(color: AppColors.textSecondary, height: 1.4)),
          ]),
        ),
      ),
      bottomNavigationBar: const CustomerBottomNav(currentIndex: 2),
    );
  }
}
