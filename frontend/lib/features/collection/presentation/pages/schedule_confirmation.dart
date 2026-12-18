import 'package:flutter/material.dart';

import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';

class ScheduleConfirmationPage extends StatelessWidget {
  final String wasteType;
  final String pickupDate;
  final String pickupTime;
  final String location;
  final String? collectorType;

  const ScheduleConfirmationPage({
    super.key,
    required this.wasteType,
    required this.pickupDate,
    required this.pickupTime,
    required this.location,
    this.collectorType,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Request confirmed')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: responsivePagePadding(context),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Column(
                children: [
                  const SizedBox(height: 24),
                  Container(
                    width: 72,
                    height: 72,
                    decoration: const BoxDecoration(color: AppColors.primaryTint, shape: BoxShape.circle),
                    child: const Icon(Icons.check_rounded, color: AppColors.primary, size: 40),
                  ),
                  const SizedBox(height: 20),
                  Text('Pickup scheduled', style: Theme.of(context).textTheme.headlineSmall),
                  const SizedBox(height: 8),
                  const Text(
                    'Your waste collection request has been received. Keep this summary for your records.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.textSecondary, height: 1.45),
                  ),
                  const SizedBox(height: 24),
                  SectionCard(
                    child: Column(
                      children: [
                        if (collectorType != null && collectorType!.isNotEmpty) ...[
                          _detailRow('Collector', collectorType!, highlighted: true),
                          const Divider(height: 24),
                        ],
                        _detailRow('Waste type', wasteType),
                        const Divider(height: 24),
                        _detailRow('Date', pickupDate),
                        const Divider(height: 24),
                        _detailRow('Time', pickupTime),
                        const Divider(height: 24),
                        _detailRow('Address', location),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(Icons.home_outlined, size: 18),
                      label: const Text('Back to home'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  static Widget _detailRow(String label, String value, {bool highlighted = false}) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 94,
          child: Text(label, style: const TextStyle(color: AppColors.textMuted, fontSize: 13)),
        ),
        Expanded(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: TextStyle(
              color: highlighted ? AppColors.primary : AppColors.textPrimary,
              fontSize: 14,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}
