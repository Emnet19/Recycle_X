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

/// Dedicated dashboard for Community Collectors / cooperatives.
class CommunityCollectorHomePage extends StatefulWidget {
  const CommunityCollectorHomePage({super.key});

  @override
  State<CommunityCollectorHomePage> createState() => _CommunityCollectorHomePageState();
}

class _CommunityCollectorHomePageState extends State<CommunityCollectorHomePage> {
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
    final hub = user?.zoneOrSubcity?.trim().isNotEmpty == true
        ? user!.zoneOrSubcity!
        : 'Neighborhood Hub';

    final awaitingAccept = _assigned.where((p) => p.status == 'ASSIGNED').toList();
    final ongoing =
        _assigned.where((p) => p.status == 'ACCEPTED' || p.status == 'IN_PROGRESS').toList();
    final completed = _assigned.where((p) => p.status == 'COMPLETED').toList();

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Community Collector',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            Text('$name • $hub',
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
                      color: AppColors.communityCollectorRole.withValues(alpha: 0.10),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.groups_outlined,
                        color: AppColors.communityCollectorRole),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Community Cooperative Hub',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Community Zone: $hub',
                          style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  OutlinedButton(
                    onPressed: () =>
                        Navigator.pushReplacementNamed(context, Routes.collectorAssignments),
                    child: const Text('Assignments'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: MetricTile(
                    label: 'Pending',
                    value: '${awaitingAccept.length}',
                    accent: AppColors.warning,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: MetricTile(
                    label: 'Active',
                    value: '${ongoing.length}',
                    accent: AppColors.communityCollectorRole,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: MetricTile(
                    label: 'Completed',
                    value: '${completed.length}',
                    accent: AppColors.primary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            if (_loading)
              const LoadingStateView(message: 'Loading community collection tasks...')
            else if (_error != null)
              ErrorStateView(message: _error!, onRetry: _load)
            else ...[
              SectionHeader(
                title: 'Active Community Assignments',
                subtitle: 'Update intake status and record collected weights',
                trailing: Text(
                  '${awaitingAccept.length + ongoing.length} open',
                  style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
              ),
              const SizedBox(height: 10),
              if (awaitingAccept.isEmpty && ongoing.isEmpty)
                const EmptyStateView(
                  icon: Icons.volunteer_activism_outlined,
                  title: 'No open community pickups',
                  subtitle: 'Community assignments dispatched to you will appear here.',
                )
              else
                ...[...awaitingAccept, ...ongoing].map(
                  (p) => PickupSummaryCard(
                    pickup: p,
                    showCustomerInfo: true,
                    showCollectorInfo: false,
                    actions: buildCollectorActions(context, p, onUpdated: _load),
                  ),
                ),
              const SizedBox(height: 18),
              SectionHeader(
                title: 'Neighborhood Queue',
                subtitle: 'Pending customer pickups within $hub',
                trailing: Text(
                  '${_available.length}',
                  style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
              ),
              const SizedBox(height: 10),
              if (_available.isEmpty)
                const EmptyStateView(
                  icon: Icons.explore_outlined,
                  title: 'No pending neighborhood pickups',
                  subtitle: 'No unassigned requests in your community area right now.',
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
        roleOverride: AppStrings.roleCommunityCollector,
      ),
    );
  }
}
