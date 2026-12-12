import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';

class NearbyCollectorsPage extends StatelessWidget {
  const NearbyCollectorsPage({super.key});
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Nearby Collectors')),
      body: const Padding(
        padding: EdgeInsets.all(20),
        child: Text('Nearby collectors are not available from the Day 1 backend API. No mock collector data is shown.', style: TextStyle(color: AppColors.textSecondary, height: 1.4)),
      ),
    );
  }
}
