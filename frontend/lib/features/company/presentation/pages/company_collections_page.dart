import 'package:flutter/material.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../collection/models/pickup_model.dart';
import '../../services/company_service.dart';

class CompanyCollectionsPage extends StatefulWidget {
  const CompanyCollectionsPage({super.key});

  @override
  State<CompanyCollectionsPage> createState() => _CompanyCollectionsPageState();
}

class _CompanyCollectionsPageState extends State<CompanyCollectionsPage> {
  bool _loading = true;
  String? _error;
  String _filter = 'ALL';
  List<PickupModel> _collections = [];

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
      final items = await CompanyService.collections();
      if (!mounted) return;
      setState(() => _collections = items);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = friendlyApiError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<PickupModel> get _filtered {
    if (_filter == 'ALL') return _collections;
    if (_filter == 'ACTIVE') {
      return _collections
          .where((c) => const ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(c.status))
          .toList();
    }
    return _collections.where((c) => c.status == _filter).toList();
  }

  @override
  Widget build(BuildContext context) {
    final items = _filtered;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Collection Records'),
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
                  _chip('ALL', 'All (${_collections.length})'),
                  _chip('ACTIVE', 'In Pipeline'),
                  _chip('COMPLETED', 'Completed'),
                  _chip('CANCELLED', 'Cancelled'),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_loading)
              const LoadingStateView(message: 'Loading collection records...')
            else if (_error != null)
              ErrorStateView(message: _error!, onRetry: _load)
            else if (items.isEmpty)
              const EmptyStateView(
                icon: Icons.inventory_2_outlined,
                title: 'No matching collection records',
                subtitle: 'Records assigned to your recycling facility will appear here.',
              )
            else
              ...items.map(
                (c) => PickupSummaryCard(
                  pickup: c,
                  showCustomerInfo: true,
                  showCollectorInfo: true,
                ),
              ),
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(
        currentIndex: 1,
        roleOverride: AppStrings.roleCompany,
      ),
    );
  }

  Widget _chip(String key, String label) {
    final selected = _filter == key;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        selectedColor: AppColors.companyRole.withValues(alpha: 0.12),
        side: BorderSide(color: selected ? AppColors.companyRole : AppColors.border),
        labelStyle: TextStyle(
          fontSize: 12,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          color: selected ? AppColors.companyRole : AppColors.textSecondary,
        ),
        onSelected: (_) => setState(() => _filter = key),
      ),
    );
  }
}
