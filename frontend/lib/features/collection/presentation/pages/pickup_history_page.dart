import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/app_router.dart';
import '../../models/pickup_model.dart';
import '../../services/collection_service.dart';

class PickupHistoryPage extends StatefulWidget {
  const PickupHistoryPage({super.key});

  @override
  State<PickupHistoryPage> createState() => _PickupHistoryPageState();
}

class _PickupHistoryPageState extends State<PickupHistoryPage> {
  static const List<({String value, String label})> _statusOptions = [
    (value: 'ALL', label: 'All statuses'),
    (value: 'COMPLETED', label: 'Completed'),
    (value: 'PENDING', label: 'Pending'),
    (value: 'ASSIGNED', label: 'Assigned'),
    (value: 'ACCEPTED', label: 'Accepted'),
    (value: 'IN_PROGRESS', label: 'In Progress'),
    (value: 'CANCELLED', label: 'Cancelled'),
    (value: 'REJECTED', label: 'Rejected'),
  ];

  static const List<({String value, String label})> _categoryOptions = [
    (value: 'ALL', label: 'All categories'),
    (value: 'paper', label: 'Paper & Cardboard'),
    (value: 'metal', label: 'Glass & Metal'),
    (value: 'plastic', label: 'Plastic & PET'),
    (value: 'organic', label: 'Organic Waste'),
    (value: 'electronic', label: 'Electronics'),
  ];

  bool _loading = true;
  String? _error;
  List<PickupModel> _pickups = [];
  String _selectedStatus = 'ALL';
  String _selectedCategory = 'ALL';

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

  List<PickupModel> get _filteredPickups {
    return _pickups.where((pickup) {
      if (_selectedStatus != 'ALL' && pickup.status != _selectedStatus) {
        return false;
      }
      if (_selectedCategory != 'ALL' &&
          !pickup.categories.any((c) => c.toLowerCase() == _selectedCategory)) {
        return false;
      }
      return true;
    }).toList();
  }

  int get _completedCount => _pickups.where((p) => p.status == 'COMPLETED').length;

  String _historyDate(PickupModel pickup) {
    final date = pickup.completedAt ?? pickup.scheduledDate ?? pickup.createdAt;
    if (date == null) return '-';
    return DateFormat('MMM dd, yyyy').format(date.toLocal());
  }

  String _historyDetailLine(PickupModel pickup) {
    final dateStr = _historyDate(pickup);
    if (pickup.collectorName != null && pickup.collectorName!.trim().isNotEmpty) {
      return '$dateStr • ${pickup.collectorName!.trim()}';
    }
    if (pickup.status == 'CANCELLED') {
      String? note;
      for (final entry in pickup.statusHistory.reversed) {
        if (entry.status == 'CANCELLED' && entry.note != null && entry.note!.trim().isNotEmpty) {
          note = entry.note!.trim();
          break;
        }
      }
      return '$dateStr • ${note ?? 'Cancelled'}';
    }
    if (pickup.status == 'PENDING') {
      return '$dateStr • Awaiting assignment';
    }
    return '$dateStr • ${pickup.status.replaceAll('_', ' ')}';
  }

  void _openRecordDetails(PickupModel pickup) {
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
                  _HistoryStatusBadge(status: pickup.status),
                ],
              ),
              const SizedBox(height: 16),
              _detailRow('Pickup date', _historyDate(pickup)),
              _detailRow('Address', pickup.addressLabel.isEmpty ? '-' : pickup.addressLabel),
              if (pickup.formattedEffectiveWeight != null)
                _detailRow(
                  pickup.actualWeightKg != null ? 'Actual weight' : 'Estimated weight',
                  pickup.formattedEffectiveWeight!,
                ),
              if (pickup.collectorName != null) _detailRow('Collector', pickup.collectorName!),
              if (pickup.companyName != null) _detailRow('Receiving company', pickup.companyName!),
              if (pickup.notes != null && pickup.notes!.isNotEmpty)
                _detailRow('Instructions', pickup.notes!),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () {
                    Navigator.pop(ctx);
                    Navigator.pushNamed(context, Routes.pickupTracking, arguments: pickup);
                  },
                  icon: const Icon(Icons.timeline_rounded, size: 18),
                  label: const Text('View status timeline'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 118,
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

  @override
  Widget build(BuildContext context) {
    final visiblePickups = _filteredPickups;
    final hasActiveFilters = _selectedStatus != 'ALL' || _selectedCategory != 'ALL';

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
                      'Pickup History',
                      style: TextStyle(
                        fontSize: 23,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                        letterSpacing: -0.4,
                      ),
                    ),
                  ),
                  Text(
                    '$_completedCount completed',
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w500,
                      color: AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            ),

            // Filter dropdowns
            Container(
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(18, 2, 18, 14),
              child: Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _selectedStatus,
                      isExpanded: true,
                      decoration: _filterDecoration(),
                      items: _statusOptions
                          .map((opt) => DropdownMenuItem(
                                value: opt.value,
                                child: Text(
                                  opt.label,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 13.5),
                                ),
                              ))
                          .toList(),
                      onChanged: (value) {
                        if (value != null) setState(() => _selectedStatus = value);
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _selectedCategory,
                      isExpanded: true,
                      decoration: _filterDecoration(),
                      items: _categoryOptions
                          .map((opt) => DropdownMenuItem(
                                value: opt.value,
                                child: Text(
                                  opt.label,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 13.5),
                                ),
                              ))
                          .toList(),
                      onChanged: (value) {
                        if (value != null) setState(() => _selectedCategory = value);
                      },
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),

            // History list
            Expanded(
              child: RefreshIndicator(
                onRefresh: _load,
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(18, 16, 18, 24),
                  children: [
                    if (_loading)
                      const LoadingStateView(message: 'Loading pickup history...')
                    else if (_error != null)
                      ErrorStateView(message: _error!, onRetry: _load)
                    else if (visiblePickups.isEmpty)
                      EmptyStateView(
                        icon: Icons.history_rounded,
                        title: hasActiveFilters ? 'No matching history' : 'No pickup history yet',
                        subtitle: hasActiveFilters
                            ? 'No pickup records match the selected status and category filters.'
                            : 'Your completed, pending, and past pickup requests will appear here.',
                        action: hasActiveFilters
                            ? OutlinedButton(
                                onPressed: () => setState(() {
                                  _selectedStatus = 'ALL';
                                  _selectedCategory = 'ALL';
                                }),
                                child: const Text('Clear filters'),
                              )
                            : null,
                      )
                    else
                      ...visiblePickups.map(
                        (pickup) => _HistoryCard(
                          pickup: pickup,
                          detailLine: _historyDetailLine(pickup),
                          onTap: () => _openRecordDetails(pickup),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 2),
    );
  }

  InputDecoration _filterDecoration() {
    return InputDecoration(
      filled: true,
      fillColor: Colors.white,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.primary, width: 1.5),
      ),
    );
  }
}

class _HistoryCard extends StatelessWidget {
  final PickupModel pickup;
  final String detailLine;
  final VoidCallback onTap;

  const _HistoryCard({
    required this.pickup,
    required this.detailLine,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final headline = [
      pickup.friendlyCategoryLabel,
      if (pickup.formattedEffectiveWeight != null) pickup.formattedEffectiveWeight!,
    ].join(' • ');

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.border),
              boxShadow: const [
                BoxShadow(color: Color(0x050F172A), blurRadius: 8, offset: Offset(0, 2)),
              ],
            ),
            child: Row(
              children: [
                Expanded(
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
                          _HistoryStatusBadge(status: pickup.status),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        headline,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        detailLine,
                        style: const TextStyle(fontSize: 13, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                const Icon(
                  Icons.chevron_right_rounded,
                  size: 22,
                  color: AppColors.textMuted,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _HistoryStatusBadge extends StatelessWidget {
  final String status;

  const _HistoryStatusBadge({required this.status});

  @override
  Widget build(BuildContext context) {
    final (String label, Color fg, Color bg) = switch (status) {
      'COMPLETED' => ('Completed', AppColors.success, AppColors.primaryTint),
      'PENDING' => ('Pending', AppColors.warning, const Color(0xFFFEF3C7)),
      'CANCELLED' => ('Cancelled', AppColors.error, const Color(0xFFFEE2E2)),
      'REJECTED' => ('Rejected', AppColors.error, const Color(0xFFFEE2E2)),
      'ASSIGNED' => ('Assigned', AppColors.primary, AppColors.primaryTint),
      'ACCEPTED' => ('Accepted', AppColors.primary, AppColors.primaryTint),
      'IN_PROGRESS' => ('In Progress', AppColors.info, const Color(0xFFDBEAFE)),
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
