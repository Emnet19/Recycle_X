import 'package:flutter/material.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../collection/models/pickup_model.dart';
import '../../../collection/services/collection_service.dart';
import 'collector_shared.dart';

/// Shared Assignments & Collection History view for Kebele and Community Collectors.
class CollectorAssignmentsPage extends StatefulWidget {
  const CollectorAssignmentsPage({super.key});

  @override
  State<CollectorAssignmentsPage> createState() => _CollectorAssignmentsPageState();
}

class _CollectorAssignmentsPageState extends State<CollectorAssignmentsPage> {
  bool _loading = true;
  String? _error;
  String _filter = 'ALL';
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

  List<PickupModel> get _items {
    switch (_filter) {
      case 'ASSIGNED':
        return _assigned.where((p) => p.status == 'ASSIGNED').toList();
      case 'ACTIVE':
        return _assigned
            .where((p) => p.status == 'ACCEPTED' || p.status == 'IN_PROGRESS')
            .toList();
      case 'COMPLETED':
        return _assigned.where((p) => p.status == 'COMPLETED').toList();
      case 'AVAILABLE':
        return _available;
      case 'ALL':
      default:
        return _assigned;
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final showActions = _filter != 'AVAILABLE';

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Assignments & History'),
        actions: [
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
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _chip('ALL', 'All Assigned (${_assigned.length})'),
                  _chip('ASSIGNED', 'Pending Accept'),
                  _chip('ACTIVE', 'In Progress'),
                  _chip('COMPLETED', 'Completed'),
                  _chip('AVAILABLE', 'Area Pending (${_available.length})'),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_loading)
              const LoadingStateView(message: 'Loading assignments...')
            else if (_error != null)
              ErrorStateView(message: _error!, onRetry: _load)
            else if (items.isEmpty)
              const EmptyStateView(
                icon: Icons.assignment_outlined,
                title: 'No pickups in this view',
                subtitle: 'Switch filters above or pull down to refresh.',
              )
            else
              ...items.map(
                (p) => PickupSummaryCard(
                  pickup: p,
                  showCustomerInfo: true,
                  showCollectorInfo: false,
                  actions: showActions
                      ? buildCollectorActions(context, p, onUpdated: _load)
                      : const [],
                ),
              ),
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 1),
    );
  }

  Widget _chip(String key, String label) {
    final selected = _filter == key;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        selectedColor: AppColors.primaryTint,
        side: BorderSide(color: selected ? AppColors.primary : AppColors.border),
        labelStyle: TextStyle(
          fontSize: 12,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          color: selected ? AppColors.primary : AppColors.textSecondary,
        ),
        onSelected: (_) => setState(() => _filter = key),
      ),
    );
  }
}
