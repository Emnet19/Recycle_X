import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/app_router.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/models/pickup_model.dart';
import '../../../collection/services/collection_service.dart';

class CustomerHomePage extends StatefulWidget {
  const CustomerHomePage({super.key});

  @override
  State<CustomerHomePage> createState() => _CustomerHomePageState();
}

class _CustomerHomePageState extends State<CustomerHomePage> {
  bool _loading = true;
  String? _error;
  List<PickupModel> _pickups = [];

  @override
  void initState() {
    super.initState();
    _loadPickups();
  }

  Future<void> _loadPickups() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final items = await CollectionService.myPickups();
      if (!mounted) return;
      setState(() => _pickups = items);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = friendlyApiError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().appUser;
    final name = user?.displayName?.trim().isNotEmpty == true ? user!.displayName! : 'Customer';

    final activePickups = _pickups
        .where((p) => const ['PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(p.status))
        .toList();
    final completedCount = _pickups.where((p) => p.status == 'COMPLETED').length;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('RecycleX', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            Text(
              'Welcome back, $name',
              style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => Navigator.pushNamed(context, Routes.notifications),
            icon: const Icon(Icons.notifications_none_rounded, color: AppColors.textSecondary),
          ),
          IconButton(
            tooltip: 'Refresh',
            onPressed: _loadPickups,
            icon: const Icon(Icons.refresh_rounded, color: AppColors.textSecondary),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadPickups,
        child: ListView(
          padding: responsivePagePadding(context),
          children: [
            // Primary call to action
            SectionCard(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Need waste picked up?',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Schedule a doorstep pickup or submit an urgent emergency request.',
                    style: TextStyle(fontSize: 13, color: AppColors.textSecondary, height: 1.4),
                  ),
                  const SizedBox(height: 14),
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final compact = constraints.maxWidth < 360;
                        final requestButton = ElevatedButton.icon(
                          onPressed: () async {
                            await Navigator.pushNamed(context, Routes.schedulePick);
                            if (mounted) _loadPickups();
                          },
                          icon: const Icon(Icons.add_rounded, size: 18),
                          label: const Text('Request Pickup'),
                        );
                        final emergencyButton = OutlinedButton.icon(
                          onPressed: () async {
                            await Navigator.pushNamed(context, Routes.emergencyPickup);
                            if (mounted) _loadPickups();
                          },
                          icon: const Icon(Icons.warning_amber_rounded,
                              size: 18, color: AppColors.warning),
                          label: const Text('Emergency'),
                        );
                        if (compact) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [requestButton, const SizedBox(height: 8), emergencyButton],
                          );
                        }
                        return Row(
                          children: [
                            Expanded(child: requestButton),
                            const SizedBox(width: 10),
                            Expanded(child: emergencyButton),
                          ],
                        );
                      },
                    ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // Summary metrics from real API records
            Row(
              children: [
                Expanded(
                  child: MetricTile(
                    label: 'Active Requests',
                    value: '${activePickups.length}',
                    accent: AppColors.info,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: MetricTile(
                    label: 'Completed',
                    value: '$completedCount',
                    accent: AppColors.primary,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: MetricTile(
                    label: 'Total',
                    value: '${_pickups.length}',
                    accent: AppColors.textPrimary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            SectionHeader(
              title: 'Active Pickups',
              subtitle: 'Tap any request to view full details and timeline',
              trailing: TextButton(
                onPressed: () => Navigator.pushReplacementNamed(context, Routes.schedulePick),
                child: const Text('View all'),
              ),
            ),
            const SizedBox(height: 10),

            if (_loading)
              const LoadingStateView(message: 'Loading your pickup requests...')
            else if (_error != null)
              ErrorStateView(message: _error!, onRetry: _loadPickups)
            else if (activePickups.isEmpty)
              EmptyStateView(
                icon: Icons.local_shipping_outlined,
                title: 'No active pickups',
                subtitle: 'Schedule a collection whenever you have recyclables ready.',
                action: OutlinedButton(
                  onPressed: () => Navigator.pushReplacementNamed(context, Routes.schedulePick),
                  child: const Text('Schedule a Pickup'),
                ),
              )
            else
              ...activePickups.take(4).map((p) => PickupSummaryCard(pickup: p)),

            if (!_loading && _error == null && _pickups.isNotEmpty) ...[
              const SizedBox(height: 16),
              const SectionHeader(title: 'Recent Activity'),
              const SizedBox(height: 10),
              ..._pickups
                  .where((p) => !activePickups.contains(p))
                  .take(3)
                  .map((p) => PickupSummaryCard(pickup: p)),
              if (_pickups.every((p) => activePickups.contains(p)))
                const SectionCard(
                  child: Text(
                    'No completed or cancelled history yet.',
                    style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                  ),
                ),
            ],
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 0),
    );
  }
}
