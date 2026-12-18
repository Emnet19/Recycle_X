import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/models/pickup_model.dart';
import '../../services/company_service.dart';

class CompanyHomePage extends StatefulWidget {
  const CompanyHomePage({super.key});

  @override
  State<CompanyHomePage> createState() => _CompanyHomePageState();
}

class _CompanyHomePageState extends State<CompanyHomePage> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _profile;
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
      final results = await Future.wait([
        CompanyService.getProfile(),
        CompanyService.collections(),
      ]);
      if (!mounted) return;
      setState(() {
        _profile = results[0] as Map<String, dynamic>;
        _collections = results[1] as List<PickupModel>;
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
    final authUser = context.watch<AuthProvider>().appUser;
    final companyName =
        _profile?['companyName']?.toString() ?? authUser?.companyName ?? authUser?.displayName ?? 'Company';
    final status = _profile?['status']?.toString() ?? authUser?.status ?? 'ACTIVE';

    final inTransit = _collections
        .where((c) => const ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(c.status))
        .length;
    final completed = _collections.where((c) => c.status == 'COMPLETED').toList();
    final totalKg = completed.fold<double>(
      0,
      (sum, c) => sum + (c.actualWeightKg ?? c.estimatedWeightKg ?? 0),
    );

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Company Dashboard',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            Text(companyName, style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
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
            if (_loading)
              const LoadingStateView(message: 'Loading company overview...')
            else if (_error != null)
              ErrorStateView(message: _error!, onRetry: _load)
            else ...[
              SectionCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 42,
                          height: 42,
                          decoration: BoxDecoration(
                            color: AppColors.companyRole.withValues(alpha: 0.10),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(Icons.business_rounded, color: AppColors.companyRole),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                companyName,
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.textPrimary,
                                ),
                              ),
                              Text(
                                _profile?['email']?.toString() ?? authUser?.email ?? '-',
                                style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                              ),
                            ],
                          ),
                        ),
                        StatusBadge(label: status),
                      ],
                    ),
                    const SizedBox(height: 12),
                    const Divider(),
                    const SizedBox(height: 10),
                    _infoLine('Registration No.', _profile?['registrationNumber']?.toString() ?? '-'),
                    _infoLine('Contact Person', _profile?['fullName']?.toString() ?? '-'),
                    _infoLine('Phone', _profile?['phoneNumber']?.toString() ?? '-'),
                    _infoLine('Operating Zone', _profile?['zoneOrSubcity']?.toString() ?? '-'),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: MetricTile(
                      label: 'In Pipeline',
                      value: '$inTransit',
                      accent: AppColors.info,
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
                  const SizedBox(width: 10),
                  Expanded(
                    child: MetricTile(
                      label: 'Recovered (kg)',
                      value: totalKg.toStringAsFixed(0),
                      accent: AppColors.companyRole,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              SectionHeader(
                title: 'Recent Collection Records',
                subtitle: 'Records assigned to your facility',
                trailing: TextButton(
                  onPressed: () =>
                      Navigator.pushReplacementNamed(context, Routes.companyCollections),
                  child: const Text('View all'),
                ),
              ),
              const SizedBox(height: 10),
              if (_collections.isEmpty)
                const EmptyStateView(
                  icon: Icons.inventory_2_outlined,
                  title: 'No linked collections yet',
                  subtitle:
                      'Collection records consigned to your company by dispatch will appear here.',
                )
              else
                ..._collections.take(4).map(
                      (c) => PickupSummaryCard(
                        pickup: c,
                        showCustomerInfo: true,
                        showCollectorInfo: true,
                      ),
                    ),
            ],
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(
        currentIndex: 0,
        roleOverride: AppStrings.roleCompany,
      ),
    );
  }

  Widget _infoLine(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          SizedBox(
            width: 120,
            child: Text(label, style: const TextStyle(fontSize: 13, color: AppColors.textMuted)),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
