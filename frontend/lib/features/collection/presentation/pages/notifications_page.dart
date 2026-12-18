import 'package:flutter/material.dart';

import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';

/// Honest empty state until a notifications endpoint is provided by the API.
class NotificationsPage extends StatelessWidget {
  const NotificationsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Notifications')),
      body: ListView(
        padding: responsivePagePadding(context),
        children: const [
          EmptyStateView(
            icon: Icons.notifications_none_rounded,
            title: 'No notifications yet',
            subtitle: 'Notifications will appear here when the backend notification service is available.',
          ),
        ],
      ),
    );
  }
}
