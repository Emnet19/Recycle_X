import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';

class WalletPage extends StatelessWidget {
  const WalletPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('My Wallet', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.bold)), backgroundColor: AppColors.background, foregroundColor: AppColors.greenText, elevation: 0),
      body: const Padding(
        padding: EdgeInsets.all(20),
        child: Text('Wallet is not part of the Day 1 backend integration. No mock balance or transactions are shown.', style: TextStyle(color: AppColors.textSecondary, height: 1.4)),
      ),
    );
  }
}
