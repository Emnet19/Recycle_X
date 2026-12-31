import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/app_router.dart';
import '../../models/pickup_model.dart';
import '../../services/collection_service.dart';

enum _PickupsTab { active, assigned, pending, cancelled }

class MyPickupsPage extends StatefulWidget {
  const MyPickupsPage({super.key});

  @override
  State<MyPickupsPage> createState() => _MyPickupsPageState();
}

class _MyPickupsPageState extends State<MyPickupsPage> {
  bool _loading = true;
  String? _error;
  List<PickupModel> _pickups = [];
  _PickupsTab _selectedTab = _PickupsTab.active;

  static const Set<String> _assignedStatuses = {'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'};
  static const Set<String> _activeStatuses = {'PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'};
  static const Set<String> _cancelledStatuses = {'CANCELLED', 'REJECTED'};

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
      final list = await CollectionService.myPickups(limit: 100);
      if (!mounted) return;
      setState(() => _pickups = list);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = friendlyApiError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openNewPickup() async {
    await Navigator.pushNamed(context, Routes.schedulePick);
    if (mounted) _load();
  }

  Future<void> _openTracking(PickupModel pickup) async {
    await Navigator.pushNamed(context, Routes.pickupTracking, arguments: pickup);
    if (mounted) _load();
  }

  Future<void> _cancelPickup(PickupModel pickup) async {
    final confirmed = await showConfirmDialog(
      context,
      title: 'Cancel Pickup Request',
      message: 'Are you sure you want to cancel pickup ${pickup.shortRef}?',
      confirmLabel: 'Cancel Request',
      destructive: true,
    );
    if (!confirmed) return;

    try {
      await CollectionService.cancelMyPickup(pickup.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Pickup request cancelled.'),
          backgroundColor: AppColors.primary,
        ),
      );
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyApiError(e)), backgroundColor: AppColors.error),
        );
      }
    }
  }

  List<PickupModel> get _activePickups =>
      _pickups.where((p) => _activeStatuses.contains(p.status)).toList();

  List<PickupModel> get _assignedPickups =>
      _pickups.where((p) => _assignedStatuses.contains(p.status)).toList();

  List<PickupModel> get _pendingPickups =>
      _pickups.where((p) => p.status == 'PENDING').toList();

  List<PickupModel> get _cancelledPickups =>
      _pickups.where((p) => _cancelledStatuses.contains(p.status)).toList();

  List<PickupModel> get _filteredPickups {
    switch (_selectedTab) {
      case _PickupsTab.active:
        return _activePickups;
      case _PickupsTab.assigned:
        return _assignedPickups;
      case _PickupsTab.pending:
        return _pendingPickups;
      case _PickupsTab.cancelled:
        return _cancelledPickups;
    }
  }

  String _formatSchedule(DateTime? date) {
    if (date == null) return 'Schedule pending';
    final local = date.toLocal();
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final tomorrow = today.add(const Duration(days: 1));
    final target = DateTime(local.year, local.month, local.day);
    final timeStr = DateFormat('h:mm a').format(local);

    if (target == today) return 'Today, $timeStr';
    if (target == tomorrow) return 'Tomorrow, $timeStr';
    return '${DateFormat('MMM d').format(local)}, $timeStr';
  }

  String _tabEmptyTitle() {
    switch (_selectedTab) {
      case _PickupsTab.active:
        return 'No active pickups';
      case _PickupsTab.assigned:
        return 'No assigned pickups';
      case _PickupsTab.pending:
        return 'No pending pickups';
      case _PickupsTab.cancelled:
        return 'No cancelled pickups';
    }
  }

  String _tabEmptySubtitle() {
    switch (_selectedTab) {
      case _PickupsTab.active:
        return 'There are currently no active pickups. Tap "+ New pickup" to schedule one.';
      case _PickupsTab.assigned:
        return 'There are currently no pickups with an assigned collector.';
      case _PickupsTab.pending:
        return 'There are currently no pickups awaiting collector assignment.';
      case _PickupsTab.cancelled:
        return 'There are currently no cancelled or declined pickup requests.';
    }
  }

  @override
  Widget build(BuildContext context) {
    final activeCount = _activePickups.length;
    final assignedCount = _assignedPickups.length;
    final pendingCount = _pendingPickups.length;
    final cancelledCount = _cancelledPickups.length;
    final visiblePickups = _filteredPickups;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            // Header
            Container(
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(18, 14, 18, 12),
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      'My Pickups',
                      style: TextStyle(
                        fontSize: 23,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                        letterSpacing: -0.4,
                      ),
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: _openNewPickup,
                    icon: const Icon(Icons.add_rounded, size: 18),
                    label: const Text('New pickup'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      minimumSize: const Size(0, 38),
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                      shape: const StadiumBorder(),
                      textStyle: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),

            // Status filter tabs
            Container(
              width: double.infinity,
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(18, 2, 18, 14),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _tabPill(
                      tab: _PickupsTab.active,
                      label: 'Active ($activeCount)',
                    ),
                    const SizedBox(width: 8),
                    _tabPill(
                      tab: _PickupsTab.assigned,
                      label: assignedCount > 0 ? 'Assigned ($assignedCount)' : 'Assigned',
                    ),
                    const SizedBox(width: 8),
                    _tabPill(
                      tab: _PickupsTab.pending,
                      label: pendingCount > 0 ? 'Pending ($pendingCount)' : 'Pending',
                    ),
                    const SizedBox(width: 8),
                    _tabPill(
                      tab: _PickupsTab.cancelled,
                      label: cancelledCount > 0 ? 'Cancelled ($cancelledCount)' : 'Cancelled',
                    ),
                  ],
                ),
              ),
            ),
            const Divider(height: 1),

            // Content list
            Expanded(
              child: RefreshIndicator(
                onRefresh: _load,
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(18, 16, 18, 24),
                  children: [
                    if (_loading)
                      const LoadingStateView(message: 'Loading your pickups...')
                    else if (_error != null)
                      ErrorStateView(message: _error!, onRetry: _load)
                    else if (visiblePickups.isEmpty)
                      EmptyStateView(
                        icon: Icons.local_shipping_outlined,
                        title: _tabEmptyTitle(),
                        subtitle: _tabEmptySubtitle(),
                        action: _selectedTab == _PickupsTab.active
                            ? ElevatedButton.icon(
                                onPressed: _openNewPickup,
                                icon: const Icon(Icons.add_rounded, size: 18),
                                label: const Text('Request pickup'),
                              )
                            : null,
                      )
                    else
                      ...visiblePickups.map((p) => _PickupCard(
                            pickup: p,
                            scheduleText: _formatSchedule(p.scheduledDate),
                            onTrack: () => _openTracking(p),
                            onDetails: () => _showDetailsWithActions(p),
                          )),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 1),
    );
  }

  void _showDetailsWithActions(PickupModel pickup) {
    final canCancel = const ['PENDING', 'ASSIGNED', 'ACCEPTED'].contains(pickup.status);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 38,
                  height: 4,
                  decoration: BoxDecoration(
                    color: AppColors.border,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          pickup.shortRef,
                          style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          pickup.friendlyCategoryLabel,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  _PickupStatusPill(status: pickup.status),
                ],
              ),
              const SizedBox(height: 16),
              _sheetRow('Schedule', _formatSchedule(pickup.scheduledDate)),
              _sheetRow('Address', pickup.addressLabel.isEmpty ? '-' : pickup.addressLabel),
              if (pickup.formattedEffectiveWeight != null)
                _sheetRow(
                  pickup.actualWeightKg != null ? 'Measured weight' : 'Estimated weight',
                  pickup.formattedEffectiveWeight!,
                ),
              _sheetRow(
                'Collector',
                pickup.collectorName ?? 'Awaiting Kebele collector assignment',
              ),
              if (pickup.notes != null && pickup.notes!.isNotEmpty)
                _sheetRow('Instructions', pickup.notes!),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.pop(ctx);
                        _openTracking(pickup);
                      },
                      style: ElevatedButton.styleFrom(minimumSize: const Size(0, 44)),
                      child: const Text('Track pickup'),
                    ),
                  ),
                  if (canCancel) ...[
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _cancelPickup(pickup);
                        },
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(0, 44),
                          foregroundColor: AppColors.error,
                          side: BorderSide(color: AppColors.error.withValues(alpha: 0.4)),
                        ),
                        child: const Text('Cancel pickup'),
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sheetRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 112,
            child: Text(label, style: const TextStyle(fontSize: 13, color: AppColors.textMuted)),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _tabPill({required _PickupsTab tab, required String label}) {
    final selected = _selectedTab == tab;
    return InkWell(
      onTap: () => setState(() => _selectedTab = tab),
      borderRadius: BorderRadius.circular(999),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 140),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: selected ? AppColors.primary : Colors.white,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: selected ? AppColors.primary : AppColors.border,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? Colors.white : AppColors.textSecondary,
          ),
        ),
      ),
    );
  }
}

class _PickupCard extends StatelessWidget {
  final PickupModel pickup;
  final String scheduleText;
  final VoidCallback onTrack;
  final VoidCallback onDetails;

  const _PickupCard({
    required this.pickup,
    required this.scheduleText,
    required this.onTrack,
    required this.onDetails,
  });

  @override
  Widget build(BuildContext context) {
    final isAssignedOrActive = const ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(pickup.status);
    final isPending = pickup.status == 'PENDING';
    final headline = [
      pickup.friendlyCategoryLabel,
      if (pickup.formattedEffectiveWeight != null) pickup.formattedEffectiveWeight!,
    ].join(' • ');

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isAssignedOrActive ? const Color(0xFF5BB37C) : AppColors.border,
            width: isAssignedOrActive ? 1.2 : 1,
          ),
          boxShadow: const [
            BoxShadow(
              color: Color(0x060F172A),
              blurRadius: 10,
              offset: Offset(0, 3),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              spacing: 8,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  pickup.shortRef,
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textMuted,
                  ),
                ),
                _PickupStatusPill(status: pickup.status),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              headline,
              style: const TextStyle(
                fontSize: 16.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '$scheduleText • ${pickup.addressLabel}',
              style: const TextStyle(fontSize: 13, color: AppColors.textSecondary, height: 1.35),
            ),
            const SizedBox(height: 4),
            Text(
              pickup.collectorName != null && pickup.collectorName!.trim().isNotEmpty
                  ? 'Collector: ${pickup.collectorName}'
                  : (isPending
                      ? 'Awaiting Kebele collector assignment'
                      : 'Status: ${pickup.status.replaceAll('_', ' ')}'),
              style: const TextStyle(fontSize: 13, color: AppColors.textMuted),
            ),
            const SizedBox(height: 14),
            if (isAssignedOrActive)
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      onPressed: onTrack,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 42),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      child: const Text('Track pickup'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  OutlinedButton(
                    onPressed: onDetails,
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 42),
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    child: const Text('Details'),
                  ),
                ],
              )
            else
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: onDetails,
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 42),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  child: const Text('View details'),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _PickupStatusPill extends StatelessWidget {
  final String status;

  const _PickupStatusPill({required this.status});

  @override
  Widget build(BuildContext context) {
    final (String label, Color fg, Color bg) = switch (status) {
      'ASSIGNED' => ('Collector assigned', AppColors.primary, AppColors.primaryTint),
      'ACCEPTED' => ('Collector accepted', AppColors.primary, AppColors.primaryTint),
      'IN_PROGRESS' => ('Collector on the way', AppColors.primary, AppColors.primaryTint),
      'PENDING' => ('Pending', AppColors.warning, const Color(0xFFFEF3C7)),
      'COMPLETED' => ('Completed', AppColors.success, AppColors.primaryTint),
      'CANCELLED' => ('Cancelled', AppColors.error, const Color(0xFFFEE2E2)),
      'REJECTED' => ('Reassigning', AppColors.error, const Color(0xFFFEE2E2)),
      _ => (status.replaceAll('_', ' '), AppColors.textSecondary, AppColors.surfaceDark),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }
}
