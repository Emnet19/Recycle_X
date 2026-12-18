import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/models/pickup_model.dart';
import '../../../collection/services/collection_service.dart';
import 'collector_shared.dart';

class KebeleCollectorHomePage extends StatefulWidget {
  const KebeleCollectorHomePage({super.key});

  @override
  State<KebeleCollectorHomePage> createState() => _KebeleCollectorHomePageState();
}

class _KebeleCollectorHomePageState extends State<KebeleCollectorHomePage> {
  bool _loading = true;
  String? _error;
  List<PickupModel> _assigned = [];
  List<PickupModel> _available = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        CollectionService.assignedPickups(),
        CollectionService.availablePickups(),
      ]);
      if (!mounted) return;
      setState(() {
        _assigned = results[0];
        _available = results[1];
      });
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
    final name = user?.displayName?.trim().isNotEmpty == true ? user!.displayName! : 'Collector';
    final zone = user?.zoneOrSubcity?.trim().isNotEmpty == true
        ? user!.zoneOrSubcity!
        : 'Assigned Municipal Zone';

    final pendingAcceptance = _assigned.where((p) => p.status == 'ASSIGNED').toList();
    final activeTasks =
        _assigned.where((p) => p.status == 'ACCEPTED' || p.status == 'IN_PROGRESS').toList();
    final completedCount = _assigned.where((p) => p.status == 'COMPLETED').length;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Kebele Collector',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            Text('$name • $zone',
                style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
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
            onPressed: _load,
            icon: const Icon(Icons.refresh_rounded, color: AppColors.textSecondary),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: responsivePagePadding(context),
          children: [
            SectionCard(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      color: AppColors.kebeleCollectorRole.withValues(alpha: 0.10),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.account_balance_outlined,
                        color: AppColors.kebeleCollectorRole),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Municipal Kebele Route',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Service Area: $zone',
                          style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  OutlinedButton(
                    onPressed: () =>
                        Navigator.pushReplacementNamed(context, Routes.collectorAssignments),
                    child: const Text('All Tasks'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: MetricTile(
                    label: 'Action Needed',
                    value: '${pendingAcceptance.length}',
                    accent: AppColors.warning,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: MetricTile(
                    label: 'In Progress',
                    value: '${activeTasks.length}',
                    accent: AppColors.info,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: MetricTile(
                    label: 'Completed',
                    value: '$completedCount',
                    accent: AppColors.kebeleCollectorRole,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            if (_loading)
              const LoadingStateView(message: 'Loading municipal route assignments...')
            else if (_error != null)
              ErrorStateView(message: _error!, onRetry: _load)
            else ...[
              SectionHeader(
                title: 'Assigned to Me',
                subtitle: 'Accept, start, or complete pickups assigned to your route',
                trailing: Text(
                  '${_assigned.length} total',
                  style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
              ),
              const SizedBox(height: 10),
              if (pendingAcceptance.isEmpty && activeTasks.isEmpty)
                EmptyStateView(
                  icon: Icons.assignment_turned_in_outlined,
                  title: 'No active municipal pickups',
                  subtitle: _assigned.isEmpty
                      ? 'Assigned pickups from dispatch will appear here.'
                      : 'All assigned tasks are completed. View them in Assignments.',
                )
              else
                ...[...pendingAcceptance, ...activeTasks].map(
                  (p) => PickupSummaryCard(
                    pickup: p,
                    showCustomerInfo: true,
                    showCollectorInfo: false,
                    actions: buildCollectorActions(context, p, onUpdated: _load),
                  ),
                ),
              const SizedBox(height: 18),
              SectionHeader(
                title: 'Pending in Service Area',
                subtitle: 'Unassigned customer requests inside $zone (awaiting dispatch)',
                trailing: Text(
                  '${_available.length}',
                  style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
              ),
              const SizedBox(height: 10),
              if (_available.isEmpty)
                const EmptyStateView(
                  icon: Icons.location_searching_outlined,
                  title: 'No pending zone requests',
                  subtitle: 'No unassigned requests currently match your subcity.',
                )
              else
                ..._available.take(5).map(
                      (p) => PickupSummaryCard(
                        pickup: p,
                        showCustomerInfo: true,
                        showCollectorInfo: false,
                      ),
                    ),
            ],
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(
        currentIndex: 0,
        roleOverride: AppStrings.roleKebeleCollector,
      ),
    );
  }
}
