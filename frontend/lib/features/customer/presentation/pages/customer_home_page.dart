import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/app_router.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/models/pickup_model.dart';
import '../../../collection/presentation/pages/notifications_page.dart';
import '../../../collection/services/collection_service.dart';

class CustomerHomePage extends StatefulWidget {
  const CustomerHomePage({super.key});

  @override
  State<CustomerHomePage> createState() => _CustomerHomePageState();
}

class _CustomerHomePageState extends State<CustomerHomePage> {
  final TextEditingController _searchController = TextEditingController();
  bool _loading = true;
  String? _error;
  List<PickupModel> _pickups = [];
  String _searchQuery = '';

  static const List<_WasteCategoryCardData> _categories = [
    _WasteCategoryCardData(
      title: 'Plastics',
      subtitle: 'Rigid Plastics (#1, #2)',
      assetPath: 'assets/Image/cat_plastics.jpg',
      fallbackIcon: Icons.local_drink_outlined,
    ),
    _WasteCategoryCardData(
      title: 'Paper',
      subtitle: 'Cardboard & Paper',
      assetPath: 'assets/Image/cat_paper.jpg',
      fallbackIcon: Icons.inventory_2_outlined,
    ),
    _WasteCategoryCardData(
      title: 'Glass',
      subtitle: 'Jars & Bottles',
      assetPath: 'assets/Image/cat_glass.jpg',
      fallbackIcon: Icons.wine_bar_outlined,
    ),
    _WasteCategoryCardData(
      title: 'Organic',
      subtitle: 'Food Scraps',
      assetPath: 'assets/Image/cat_organic.jpg',
      fallbackIcon: Icons.eco_outlined,
    ),
  ];

  static const List<_QuickTipData> _quickTips = [
    _QuickTipData(
      title: 'Rinse it out',
      description:
          'Remove food residue from containers before recycling to prevent contamination.',
      icon: Icons.water_drop_outlined,
      highlighted: true,
    ),
    _QuickTipData(
      title: 'Flatten boxes',
      description:
          'Break down cardboard boxes flat so collectors can pack and transport more safely.',
      icon: Icons.inventory_2_outlined,
    ),
    _QuickTipData(
      title: 'Keep paper dry',
      description:
          'Store newspapers, office paper, and cartons separate from wet organic waste.',
      icon: Icons.article_outlined,
    ),
    _QuickTipData(
      title: 'Separate e-waste',
      description:
          'Set aside batteries, cables, and small electronics for dedicated safe recovery.',
      icon: Icons.battery_charging_full_outlined,
    ),
  ];

  @override
  void initState() {
    super.initState();
    _loadPickups();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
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

  Future<void> _openSchedulePickup() async {
    await Navigator.pushNamed(context, Routes.schedulePick);
    if (mounted) _loadPickups();
  }

  Future<void> _openEmergencyPickup() async {
    await Navigator.pushNamed(context, Routes.emergencyPickup);
    if (mounted) _loadPickups();
  }

  String _greeting() {
    final hour = DateTime.now().hour;
    if (hour < 12) return 'Good morning,';
    if (hour < 17) return 'Good afternoon,';
    return 'Good evening,';
  }

  String _shortPickupCode(PickupModel pickup) {
    final id = pickup.id.trim();
    if (id.isEmpty) return 'RX-NEW';
    final suffix = id.length > 4 ? id.substring(id.length - 4).toUpperCase() : id.toUpperCase();
    return 'RX-$suffix';
  }

  String _readableStatus(String status) {
    switch (status) {
      case 'PENDING':
        return 'Awaiting assignment';
      case 'ASSIGNED':
        return 'Collector assigned';
      case 'ACCEPTED':
        return 'Collector accepted';
      case 'IN_PROGRESS':
        return 'Pickup in progress';
      case 'COMPLETED':
        return 'Completed';
      case 'CANCELLED':
        return 'Cancelled';
      case 'REJECTED':
        return 'Reassigning';
      default:
        return status.replaceAll('_', ' ');
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().appUser;
    final name = user?.displayName?.trim().isNotEmpty == true ? user!.displayName! : 'Customer';

    final query = _searchQuery.trim().toLowerCase();
    final filteredCategories = query.isEmpty
        ? _categories
        : _categories
            .where((c) =>
                c.title.toLowerCase().contains(query) || c.subtitle.toLowerCase().contains(query))
            .toList();

    final filteredPickups = query.isEmpty
        ? _pickups
        : _pickups
            .where((p) =>
                p.categories.any((c) => c.toLowerCase().contains(query)) ||
                p.street.toLowerCase().contains(query) ||
                p.subcity.toLowerCase().contains(query) ||
                p.status.toLowerCase().contains(query))
            .toList();

    final activePickups = filteredPickups
        .where((p) => const ['PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(p.status))
        .toList();
    final hasAnyActive = _pickups
        .any((p) => const ['PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(p.status));

    final tipCardWidth = (MediaQuery.of(context).size.width * 0.72).clamp(240.0, 300.0);

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _loadPickups,
          child: ListView(
            padding: const EdgeInsets.only(top: 14, bottom: 24),
            children: [
              // Header row: Logo + Greeting + Notification Bell
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(
                        Icons.recycling_rounded,
                        color: Colors.white,
                        size: 22,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _greeting(),
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.textMuted,
                              height: 1.2,
                            ),
                          ),
                          Text(
                            name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Material(
                      color: Colors.white,
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => const NotificationsPage()),
                          );
                        },
                        child: Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: AppColors.border),
                          ),
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              const Icon(
                                Icons.notifications_none_rounded,
                                size: 21,
                                color: AppColors.textPrimary,
                              ),
                              if (hasAnyActive)
                                Positioned(
                                  top: 9,
                                  right: 10,
                                  child: Container(
                                    width: 7,
                                    height: 7,
                                    decoration: const BoxDecoration(
                                      color: AppColors.primary,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Search Pill
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Container(
                  height: 46,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: AppColors.border),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x080F172A),
                        blurRadius: 8,
                        offset: Offset(0, 2),
                      ),
                    ],
                  ),
                  child: TextField(
                    controller: _searchController,
                    onChanged: (value) => setState(() => _searchQuery = value),
                    textInputAction: TextInputAction.search,
                    decoration: InputDecoration(
                      hintText: 'Search waste item or pickup...',
                      hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13.5),
                      prefixIcon: const Icon(Icons.search_rounded, size: 20, color: AppColors.textMuted),
                      suffixIcon: _searchQuery.isEmpty
                          ? null
                          : IconButton(
                              icon: const Icon(Icons.close_rounded, size: 18, color: AppColors.textMuted),
                              onPressed: () {
                                _searchController.clear();
                                setState(() => _searchQuery = '');
                              },
                            ),
                      filled: false,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 18),

              // Hero Headline
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 18),
                child: Text(
                  'Recycle smarter,\nrequest a pickup',
                  style: TextStyle(
                    fontSize: 25,
                    height: 1.15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary,
                    letterSpacing: -0.6,
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // Active Pickup Banner Strip
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: _buildActivePickupCard(activePickups),
              ),
              const SizedBox(height: 20),

              // Categories Header
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Categories',
                      style: TextStyle(
                        fontSize: 16.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    GestureDetector(
                      onTap: _openSchedulePickup,
                      child: const Text(
                        'Request pickup',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: AppColors.primary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              // 2x2 Category Cards Grid
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: filteredCategories.isEmpty
                    ? const SectionCard(
                        child: Text(
                          'No matching waste categories.',
                          style: TextStyle(fontSize: 13, color: AppColors.textMuted),
                        ),
                      )
                    : _buildCategoriesGrid(filteredCategories),
              ),
              const SizedBox(height: 22),

              // Quick Tips Header
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 18),
                child: Text(
                  'Quick Tips',
                  style: TextStyle(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Horizontally scrollable Quick Tips
              SizedBox(
                height: 122,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 18),
                  itemCount: _quickTips.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 12),
                  itemBuilder: (context, index) => SizedBox(
                    width: tipCardWidth,
                    child: _QuickTipCard(tip: _quickTips[index]),
                  ),
                ),
              ),

              // Below-the-fold pickup management & emergency link (real API records)
              const SizedBox(height: 22),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Your Pickups',
                      style: TextStyle(
                        fontSize: 16.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    TextButton.icon(
                      onPressed: _openEmergencyPickup,
                      style: TextButton.styleFrom(
                        foregroundColor: AppColors.warning,
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      ),
                      icon: const Icon(Icons.warning_amber_rounded, size: 16),
                      label: const Text(
                        'Emergency',
                        style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: _buildPickupList(filteredPickups),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 0),
    );
  }

  Widget _buildActivePickupCard(List<PickupModel> activePickups) {
    if (_loading) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        child: const Row(
          children: [
            SizedBox(
              width: 14,
              height: 14,
              child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.primary),
            ),
            SizedBox(width: 12),
            Text(
              'Checking your active pickups...',
              style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
            ),
          ],
        ),
      );
    }

    if (_error != null) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          children: [
            const Icon(Icons.info_outline_rounded, size: 18, color: AppColors.error),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                _error!,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
              ),
            ),
            TextButton(
              onPressed: _loadPickups,
              style: TextButton.styleFrom(foregroundColor: AppColors.primary),
              child: const Text('Retry', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      );
    }

    if (activePickups.isEmpty) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          children: [
            Container(
              width: 8,
              height: 8,
              decoration: const BoxDecoration(
                color: AppColors.textMuted,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'No active pickup scheduled',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Tap Request pickup when recyclables are ready',
                    style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
            TextButton(
              onPressed: _openSchedulePickup,
              style: TextButton.styleFrom(foregroundColor: AppColors.primary),
              child: const Text('Schedule', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      );
    }

    final active = activePickups.first;
    final locationText = [active.street, active.subcity].where((s) => s.trim().isNotEmpty).join(', ');
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
        boxShadow: const [
          BoxShadow(
            color: Color(0x060F172A),
            blurRadius: 8,
            offset: Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: const BoxDecoration(
              color: AppColors.primary,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Active pickup • ${formatDateTime(active.scheduledDate)}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '#${_shortPickupCode(active)} • ${_readableStatus(active.status)}'
                  '${locationText.isNotEmpty ? ' • $locationText' : ''}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
              ],
            ),
          ),
          TextButton(
            onPressed: () async {
              await Navigator.pushNamed(context, Routes.pickupTracking, arguments: active);
              if (mounted) _loadPickups();
            },
            style: TextButton.styleFrom(
              foregroundColor: AppColors.primary,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: const Text(
              'Track',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCategoriesGrid(List<_WasteCategoryCardData> items) {
    final rows = <Widget>[];
    for (var i = 0; i < items.length; i += 2) {
      final left = items[i];
      final right = i + 1 < items.length ? items[i + 1] : null;
      rows.add(
        Row(
          children: [
            Expanded(
              child: _CategoryCard(
                category: left,
                onTap: _openSchedulePickup,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: right != null
                  ? _CategoryCard(
                      category: right,
                      onTap: _openSchedulePickup,
                    )
                  : const SizedBox.shrink(),
            ),
          ],
        ),
      );
      if (i + 2 < items.length) {
        rows.add(const SizedBox(height: 12));
      }
    }
    return Column(children: rows);
  }

  Widget _buildPickupList(List<PickupModel> pickups) {
    if (_loading) {
      return const LoadingStateView(message: 'Loading your pickup requests...');
    }
    if (_error != null) {
      return ErrorStateView(message: _error!, onRetry: _loadPickups);
    }
    if (pickups.isEmpty) {
      return EmptyStateView(
        icon: Icons.local_shipping_outlined,
        title: _searchQuery.trim().isEmpty ? 'No pickups yet' : 'No matching pickups',
        subtitle: _searchQuery.trim().isEmpty
            ? 'Schedule a collection whenever you have recyclables ready.'
            : 'Try another waste category, street, or subcity name.',
        action: OutlinedButton(
          onPressed: _openSchedulePickup,
          child: const Text('Schedule a Pickup'),
        ),
      );
    }
    return Column(
      children: pickups.take(4).map((p) => PickupSummaryCard(pickup: p)).toList(),
    );
  }
}

class _WasteCategoryCardData {
  final String title;
  final String subtitle;
  final String assetPath;
  final IconData fallbackIcon;

  const _WasteCategoryCardData({
    required this.title,
    required this.subtitle,
    required this.assetPath,
    required this.fallbackIcon,
  });
}

class _CategoryCard extends StatelessWidget {
  final _WasteCategoryCardData category;
  final VoidCallback onTap;

  const _CategoryCard({required this.category, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
            boxShadow: const [
              BoxShadow(
                color: Color(0x060F172A),
                blurRadius: 8,
                offset: Offset(0, 2),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: AspectRatio(
                  aspectRatio: 16 / 10,
                  child: Image.asset(
                    category.assetPath,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => Container(
                      color: AppColors.primaryTint,
                      alignment: Alignment.center,
                      child: Icon(category.fallbackIcon, color: AppColors.primary, size: 30),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 2),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      category.title,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      category.subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _QuickTipData {
  final String title;
  final String description;
  final IconData icon;
  final bool highlighted;

  const _QuickTipData({
    required this.title,
    required this.description,
    required this.icon,
    this.highlighted = false,
  });
}

class _QuickTipCard extends StatelessWidget {
  final _QuickTipData tip;

  const _QuickTipCard({required this.tip});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: tip.highlighted ? AppColors.primaryTint : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: tip.highlighted ? const Color(0xFFCBE8D5) : AppColors.border,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: tip.highlighted ? AppColors.primary : AppColors.primaryTint,
              shape: BoxShape.circle,
            ),
            child: Icon(
              tip.icon,
              size: 20,
              color: tip.highlighted ? Colors.white : AppColors.primary,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  tip.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  tip.description,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11.5,
                    height: 1.35,
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
