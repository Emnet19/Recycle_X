import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../models/pickup_model.dart';
import '../../services/collection_service.dart';

enum _StageVisualState { completed, active, upcoming }

class PickupTrackingPage extends StatefulWidget {
  final PickupModel? initialPickup;
  final String? pickupId;

  const PickupTrackingPage({
    super.key,
    this.initialPickup,
    this.pickupId,
  });

  @override
  State<PickupTrackingPage> createState() => _PickupTrackingPageState();
}

class _PickupTrackingPageState extends State<PickupTrackingPage> {
  static const MethodChannel _deviceChannel = MethodChannel('recyclex/device');

  PickupModel? _pickup;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _pickup = widget.initialPickup;
    _refreshPickup();
  }

  Future<void> _refreshPickup() async {
    final targetId = widget.pickupId ?? _pickup?.id;
    if (targetId == null || targetId.trim().isEmpty) return;

    setState(() {
      _loading = _pickup == null;
      _error = null;
    });
    try {
      final fresh = await CollectionService.myPickup(targetId);
      if (!mounted) return;
      setState(() => _pickup = fresh);
    } catch (e) {
      if (!mounted) return;
      if (_pickup == null) {
        setState(() => _error = friendlyApiError(e));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  DateTime? _timestampFor(PickupModel pickup, List<String> statuses) {
    for (final entry in pickup.statusHistory.reversed) {
      if (statuses.contains(entry.status) && entry.changedAt != null) {
        return entry.changedAt;
      }
    }
    return null;
  }

  String _formatTimelineDate(DateTime? dt) {
    if (dt == null) return '';
    final local = dt.toLocal();
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final target = DateTime(local.year, local.month, local.day);
    final timeStr = DateFormat('h:mm a').format(local);

    if (target == today) return 'Today, $timeStr';
    if (target == today.subtract(const Duration(days: 1))) return 'Yesterday, $timeStr';
    if (target == today.add(const Duration(days: 1))) return 'Tomorrow, $timeStr';
    return '${DateFormat('MMM d').format(local)}, $timeStr';
  }

  Future<void> _callCollector(String phone) async {
    try {
      final launched = await _deviceChannel.invokeMethod<bool>('dialPhone', {'phone': phone});
      if (launched == true || !mounted) return;
    } catch (_) {
      // Fall through to showing phone number dialog when platform dialer is unavailable.
    }

    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Collector Phone Number'),
        content: SelectableText(
          phone,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
        actions: [
          TextButton(
            onPressed: () {
              Clipboard.setData(ClipboardData(text: phone));
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Phone number copied to clipboard.'),
                  backgroundColor: AppColors.primary,
                ),
              );
            },
            child: const Text('Copy'),
          ),
          ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }

  (String label, Color fg, Color bg) _statusPresentation(String status) {
    switch (status) {
      case 'IN_PROGRESS':
        return ('Collector on the way', AppColors.primary, AppColors.primaryTint);
      case 'ACCEPTED':
        return ('Collector accepted', AppColors.primary, AppColors.primaryTint);
      case 'ASSIGNED':
        return ('Collector assigned', AppColors.primary, AppColors.primaryTint);
      case 'PENDING':
        return ('Pending', AppColors.warning, const Color(0xFFFEF3C7));
      case 'COMPLETED':
        return ('Completed', AppColors.success, AppColors.primaryTint);
      case 'CANCELLED':
        return ('Cancelled', AppColors.error, const Color(0xFFFEE2E2));
      case 'REJECTED':
        return ('Reassigning', AppColors.error, const Color(0xFFFEE2E2));
      default:
        return (status.replaceAll('_', ' '), AppColors.textSecondary, AppColors.surfaceDark);
    }
  }

  String _initialsFor(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((s) => s.isNotEmpty).toList();
    if (parts.isEmpty) return 'C';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  String _collectorRoleLabel(PickupModel pickup) {
    final raw = pickup.collectorRole;
    switch (raw) {
      case 'community_collector':
        return 'Community Collector';
      case 'kebele_collector':
        return 'Kebele Collector';
      default:
        return pickup.collectorZone?.trim().isNotEmpty == true
            ? '${pickup.collectorZone} Collector'
            : 'Assigned Collector';
    }
  }

  List<_TimelineStageData> _buildStages(PickupModel pickup) {
    final status = pickup.status;
    final submittedAt = _timestampFor(pickup, ['PENDING']) ?? pickup.createdAt;
    final assignedAt = _timestampFor(pickup, ['ASSIGNED', 'ACCEPTED']);
    final enRouteAt = _timestampFor(pickup, ['IN_PROGRESS']);
    final completedAt = _timestampFor(pickup, ['COMPLETED']) ?? pickup.completedAt;
    final cancelledAt = _timestampFor(pickup, ['CANCELLED', 'REJECTED']);

    final hasAssignment =
        const ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].contains(status) ||
            assignedAt != null ||
            (pickup.collectorName != null && pickup.collectorName!.trim().isNotEmpty);

    final isInProgress = status == 'IN_PROGRESS';
    final isAccepted = status == 'ACCEPTED';
    final isCompleted = status == 'COMPLETED';
    final isTerminalOffRamp = status == 'CANCELLED' || status == 'REJECTED';

    final stage1 = _TimelineStageData(
      title: 'Request submitted',
      subtitle: submittedAt != null ? _formatTimelineDate(submittedAt) : 'Recorded in backend',
      icon: Icons.check_rounded,
      state: _StageVisualState.completed,
    );

    final stage2State = hasAssignment
        ? _StageVisualState.completed
        : (status == 'PENDING' ? _StageVisualState.active : _StageVisualState.upcoming);
    final stage2Subtitle = hasAssignment
        ? [
            if (assignedAt != null) _formatTimelineDate(assignedAt),
            if (pickup.collectorName != null && pickup.collectorName!.isNotEmpty)
              pickup.collectorName!,
          ].join(' • ')
        : (isTerminalOffRamp ? 'Not assigned prior to closure' : 'Awaiting collector assignment');

    final stage2 = _TimelineStageData(
      title: 'Kebele collector assigned',
      subtitle: stage2Subtitle.isEmpty ? 'Collector assigned' : stage2Subtitle,
      icon: Icons.check_rounded,
      state: stage2State,
    );

    final stage3State = isCompleted
        ? _StageVisualState.completed
        : ((isInProgress || isAccepted) ? _StageVisualState.active : _StageVisualState.upcoming);

    final String stage3Subtitle;
    if (isCompleted) {
      stage3Subtitle = enRouteAt != null
          ? 'Dispatched ${_formatTimelineDate(enRouteAt)}'
          : 'Collector arrived at pickup address';
    } else if (isInProgress) {
      final started = enRouteAt != null ? _formatTimelineDate(enRouteAt) : 'Collector en route';
      final eta = pickup.scheduledDate != null
          ? ' • ETA ${DateFormat('h:mm a').format(pickup.scheduledDate!.toLocal())}'
          : '';
      stage3Subtitle = '$started$eta';
    } else if (isAccepted && pickup.scheduledDate != null) {
      final start = DateFormat('h:mm a').format(pickup.scheduledDate!.toLocal());
      final end = DateFormat('h:mm a').format(pickup.scheduledDate!.toLocal().add(const Duration(hours: 1)));
      stage3Subtitle = 'Expected $start - $end';
    } else if (isTerminalOffRamp) {
      stage3Subtitle = 'Collection did not proceed';
    } else {
      stage3Subtitle = 'Waiting for collector departure';
    }

    final stage3 = _TimelineStageData(
      title: 'En route to pickup address',
      subtitle: stage3Subtitle,
      icon: Icons.local_shipping_outlined,
      state: stage3State,
    );

    final stage4State = isCompleted ? _StageVisualState.completed : _StageVisualState.upcoming;
    final stage4Subtitle = isCompleted
        ? [
            if (completedAt != null) _formatTimelineDate(completedAt),
            if (pickup.actualWeightKg != null) '${pickup.actualWeightKg} kg recorded',
          ].join(' • ')
        : 'Pending handoff';

    final stage4 = _TimelineStageData(
      title: 'Collection completed',
      subtitle: stage4Subtitle.isEmpty ? 'Completed' : stage4Subtitle,
      icon: Icons.inventory_2_outlined,
      state: stage4State,
    );

    final stages = [stage1, stage2, stage3, stage4];

    if (isTerminalOffRamp) {
      String? note;
      for (final e in pickup.statusHistory.reversed) {
        if (e.status == status && e.note != null && e.note!.trim().isNotEmpty) {
          note = e.note!.trim();
          break;
        }
      }
      stages.add(
        _TimelineStageData(
          title: status == 'CANCELLED' ? 'Request cancelled' : 'Assignment declined',
          subtitle: [
            if (cancelledAt != null) _formatTimelineDate(cancelledAt),
            if (note != null) note,
          ].join(' • '),
          icon: Icons.close_rounded,
          state: _StageVisualState.active,
          isError: true,
        ),
      );
    }

    return stages;
  }

  @override
  Widget build(BuildContext context) {
    final pickup = _pickup;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            // Header
            Container(
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
              child: Row(
                children: [
                  InkWell(
                    onTap: () => Navigator.pop(context),
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: AppColors.border),
                      ),
                      child: const Icon(
                        Icons.arrow_back_rounded,
                        size: 20,
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ),
                  Expanded(
                    child: Column(
                      children: [
                        const Text(
                          'Pickup Tracking',
                          style: TextStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w700,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        if (pickup != null)
                          Text(
                            pickup.shortRef,
                            style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                          ),
                      ],
                    ),
                  ),
                  InkWell(
                    onTap: _refreshPickup,
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: AppColors.border),
                      ),
                      child: const Icon(
                        Icons.refresh_rounded,
                        size: 19,
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),

            Expanded(
              child: _loading && pickup == null
                  ? const Center(child: LoadingStateView(message: 'Loading pickup status...'))
                  : (_error != null && pickup == null
                      ? Padding(
                          padding: const EdgeInsets.all(18),
                          child: ErrorStateView(message: _error!, onRetry: _refreshPickup),
                        )
                      : (pickup == null
                          ? const Padding(
                              padding: EdgeInsets.all(18),
                              child: EmptyStateView(
                                icon: Icons.local_shipping_outlined,
                                title: 'Pickup not found',
                                subtitle: 'Select a pickup from My Pickups to view its live status.',
                              ),
                            )
                          : RefreshIndicator(
                              onRefresh: _refreshPickup,
                              child: ListView(
                                padding: const EdgeInsets.fromLTRB(18, 16, 18, 24),
                                children: [
                                  _buildStatusSummaryCard(pickup),
                                  const SizedBox(height: 14),
                                  _buildTimelineCard(pickup),
                                  const SizedBox(height: 14),
                                  _buildCollectorCard(pickup),
                                ],
                              ),
                            ))),
            ),
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 1),
    );
  }

  Widget _buildStatusSummaryCard(PickupModel pickup) {
    final (statusLabel, fg, bg) = _statusPresentation(pickup.status);
    final showEta = const ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(pickup.status) &&
        pickup.scheduledDate != null;
    final etaText = showEta
        ? 'ETA ${DateFormat('h:mm a').format(pickup.scheduledDate!.toLocal())}'
        : null;

    final weightPrefix = pickup.actualWeightKg != null ? 'Actual' : 'Estimated';
    final subParts = <String>[
      if (pickup.formattedEffectiveWeight != null) '$weightPrefix ${pickup.formattedEffectiveWeight}',
      if (pickup.addressLabel.isNotEmpty) pickup.addressLabel,
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
        boxShadow: const [
          BoxShadow(color: Color(0x060F172A), blurRadius: 10, offset: Offset(0, 3)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: double.infinity,
            child: Wrap(
              spacing: 8,
              runSpacing: 6,
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(color: fg, shape: BoxShape.circle),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        statusLabel,
                        style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: fg),
                      ),
                    ],
                  ),
                ),
                if (etaText != null)
                  Text(
                    etaText,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textMuted,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Text(
            pickup.friendlyCategoryLabel,
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary,
            ),
          ),
          if (subParts.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              subParts.join(' • '),
              style: const TextStyle(fontSize: 13.5, color: AppColors.textSecondary, height: 1.35),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildTimelineCard(PickupModel pickup) {
    final stages = _buildStages(pickup);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Status timeline',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
          ),
          const SizedBox(height: 16),
          for (var i = 0; i < stages.length; i++)
            _TimelineRow(
              stage: stages[i],
              isLast: i == stages.length - 1,
            ),
        ],
      ),
    );
  }

  Widget _buildCollectorCard(PickupModel pickup) {
    final hasCollector = pickup.collectorName != null && pickup.collectorName!.trim().isNotEmpty;
    if (!hasCollector) {
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
        ),
        child: const Row(
          children: [
            CircleAvatar(
              radius: 22,
              backgroundColor: AppColors.surfaceDark,
              child: Icon(Icons.person_outline_rounded, color: AppColors.textMuted),
            ),
            SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'No collector assigned yet',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  SizedBox(height: 3),
                  Text(
                    'Assigned collector details and phone contact will appear here once dispatched.',
                    style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    final collectorName = pickup.collectorName!.trim();
    final collectorId = pickup.collectorId?.trim();
    final shortId = collectorId != null && collectorId.isNotEmpty
        ? (collectorId.length > 6
            ? collectorId.substring(collectorId.length - 6).toUpperCase()
            : collectorId.toUpperCase())
        : null;
    final subtitle = [
      _collectorRoleLabel(pickup),
      if (shortId != null) 'ID $shortId',
    ].join(' • ');

    final phone = pickup.collectorPhone?.trim();
    final hasPhone = phone != null && phone.isNotEmpty;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 23,
            backgroundColor: AppColors.primaryTint,
            child: Text(
              _initialsFor(collectorName),
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: AppColors.primary,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  collectorName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 15.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  subtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                ),
              ],
            ),
          ),
          if (hasPhone) ...[
            const SizedBox(width: 10),
            InkWell(
              onTap: () => _callCollector(phone),
              borderRadius: BorderRadius.circular(10),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                decoration: BoxDecoration(
                  color: AppColors.primaryTint,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFFBCE2C9)),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.call_outlined, size: 16, color: AppColors.primary),
                    SizedBox(width: 6),
                    Text(
                      'Call',
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _TimelineStageData {
  final String title;
  final String subtitle;
  final IconData icon;
  final _StageVisualState state;
  final bool isError;

  const _TimelineStageData({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.state,
    this.isError = false,
  });
}

class _TimelineRow extends StatelessWidget {
  final _TimelineStageData stage;
  final bool isLast;

  const _TimelineRow({required this.stage, required this.isLast});

  @override
  Widget build(BuildContext context) {
    final Color lineColor = stage.state == _StageVisualState.completed
        ? AppColors.primary.withValues(alpha: 0.45)
        : AppColors.border;

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              _buildNode(),
              if (!isLast)
                Expanded(
                  child: Container(
                    width: 2,
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    color: lineColor,
                  ),
                ),
            ],
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 4 : 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    stage.title,
                    style: TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                      color: stage.isError
                          ? AppColors.error
                          : (stage.state == _StageVisualState.active
                              ? AppColors.primary
                              : AppColors.textPrimary),
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    stage.subtitle,
                    style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNode() {
    if (stage.isError) {
      return Container(
        width: 30,
        height: 30,
        decoration: const BoxDecoration(
          color: Color(0xFFFEE2E2),
          shape: BoxShape.circle,
        ),
        child: const Icon(Icons.close_rounded, size: 17, color: AppColors.error),
      );
    }

    switch (stage.state) {
      case _StageVisualState.completed:
        return Container(
          width: 30,
          height: 30,
          decoration: const BoxDecoration(
            color: AppColors.primary,
            shape: BoxShape.circle,
          ),
          child: Icon(stage.icon, size: 17, color: Colors.white),
        );
      case _StageVisualState.active:
        return Container(
          width: 30,
          height: 30,
          padding: const EdgeInsets.all(2),
          decoration: BoxDecoration(
            color: AppColors.primaryTint,
            shape: BoxShape.circle,
            border: Border.all(color: AppColors.primary, width: 1.5),
          ),
          child: Icon(stage.icon, size: 15, color: AppColors.primary),
        );
      case _StageVisualState.upcoming:
        return Container(
          width: 30,
          height: 30,
          decoration: BoxDecoration(
            color: AppColors.surfaceDark,
            shape: BoxShape.circle,
            border: Border.all(color: AppColors.border),
          ),
          child: Icon(stage.icon, size: 15, color: AppColors.textMuted),
        );
    }
  }
}
