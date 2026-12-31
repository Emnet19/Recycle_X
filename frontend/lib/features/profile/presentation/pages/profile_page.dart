import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/storage/session_storage.dart';
import '../../../auth/models/user_model.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/models/pickup_model.dart';
import '../../../collection/services/collection_service.dart';
import '../../../collection/services/notification_service.dart';
import '../../../company/services/company_service.dart';

class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  bool _loadingStats = true;
  bool _loadingPrefs = true;
  bool _savingPickupAlerts = false;

  int _completedCount = 0;
  double _totalRecycledKg = 0;
  String? _latestPickupAddress;
  String? _localPickupAddress;
  String? _localAvatarPath;

  bool _pickupStatusAlerts = true;
  bool _weeklyReminders = true;
  String? _loadedUserId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final uid = context.read<AuthProvider>().appUser?.uid;
    if (uid != null && uid != _loadedUserId) {
      _loadedUserId = uid;
      _loadAll();
    } else if (uid == null && _loadedUserId == null) {
      _loadingStats = false;
      _loadingPrefs = false;
    }
  }

  Future<void> _loadAll() async {
    final auth = context.read<AuthProvider>();
    final user = auth.appUser;
    if (user == null) return;

    await Future.wait([
      _loadStatsAndAddress(user),
      _loadPreferencesAndExtras(user.uid),
    ]);
  }

  Future<void> _loadStatsAndAddress(UserModel user) async {
    if (mounted) setState(() => _loadingStats = true);
    try {
      List<PickupModel> pickups = const [];
      if (user.role == AppStrings.roleCustomer) {
        pickups = await CollectionService.myPickups(limit: 100);
      } else if (user.role == AppStrings.roleKebeleCollector ||
          user.role == AppStrings.roleCommunityCollector) {
        pickups = await CollectionService.assignedPickups(limit: 100);
      } else if (user.role == AppStrings.roleCompany) {
        pickups = await CompanyService.collections();
      }

      final completed = pickups.where((p) => p.status == 'COMPLETED').toList();
      final totalKg = completed.fold<double>(
        0,
        (sum, p) => sum + (p.actualWeightKg ?? p.estimatedWeightKg ?? 0),
      );
      final addressCandidate = pickups
          .map((p) => p.addressLabel)
          .firstWhere((a) => a.trim().isNotEmpty, orElse: () => '');

      if (!mounted) return;
      setState(() {
        _completedCount = completed.length;
        _totalRecycledKg = totalKg;
        _latestPickupAddress = addressCandidate.isEmpty ? null : addressCandidate;
      });
    } catch (_) {
      // Keep zero/current counts cleanly if stats temporarily fail.
    } finally {
      if (mounted) setState(() => _loadingStats = false);
    }
  }

  Future<void> _loadPreferencesAndExtras(String userId) async {
    if (mounted) setState(() => _loadingPrefs = true);
    try {
      final extras = await SessionStorage.readUserExtras(userId);
      NotificationPreferencesModel? prefs;
      try {
        prefs = await NotificationService.getPreferences();
      } catch (_) {}

      if (!mounted) return;
      setState(() {
        _localPickupAddress = extras['pickupAddress']?.toString();
        _localAvatarPath = extras['avatarPath']?.toString();
        if (extras['weeklyReminders'] is bool) {
          _weeklyReminders = extras['weeklyReminders'] as bool;
        }
        if (prefs != null) {
          _pickupStatusAlerts = prefs.pickupNotifications;
        }
      });
    } finally {
      if (mounted) setState(() => _loadingPrefs = false);
    }
  }

  Future<void> _refreshAll() async {
    final auth = context.read<AuthProvider>();
    await auth.refreshProfile();
    await _loadAll();
  }

  Future<void> _openEditProfile() async {
    final updated = await Navigator.pushNamed(context, Routes.editProfile);
    if (!mounted) return;
    if (updated == true || updated == null) {
      await _refreshAll();
    }
  }

  Future<void> _togglePickupStatusAlerts(bool nextValue) async {
    if (_savingPickupAlerts) return;
    final previous = _pickupStatusAlerts;
    setState(() {
      _pickupStatusAlerts = nextValue;
      _savingPickupAlerts = true;
    });
    try {
      final saved = await NotificationService.updatePreferences(
        pickupNotifications: nextValue,
      );
      if (!mounted) return;
      setState(() => _pickupStatusAlerts = saved.pickupNotifications);
    } catch (e) {
      if (!mounted) return;
      setState(() => _pickupStatusAlerts = previous);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(friendlyApiError(e)), backgroundColor: AppColors.error),
      );
    } finally {
      if (mounted) setState(() => _savingPickupAlerts = false);
    }
  }

  Future<void> _toggleWeeklyReminders(bool nextValue) async {
    final uid = context.read<AuthProvider>().appUser?.uid;
    setState(() => _weeklyReminders = nextValue);
    if (uid != null && uid.isNotEmpty) {
      await SessionStorage.saveUserExtras(userId: uid, weeklyReminders: nextValue);
    }
  }

  String _initialsFor(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((s) => s.isNotEmpty).toList();
    if (parts.isEmpty) return 'U';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  String _accountTypeLabel(String role) {
    switch (role) {
      case AppStrings.roleCustomer:
        return 'Household Account';
      case AppStrings.roleKebeleCollector:
        return 'Kebele Collector';
      case AppStrings.roleCommunityCollector:
        return 'Community Collector';
      case AppStrings.roleCompany:
        return 'Company Account';
      default:
        return role.replaceAll('_', ' ');
    }
  }

  String _formattedKg(double kg) {
    if (kg == kg.roundToDouble()) return '${kg.toInt()} kg';
    return '${kg.toStringAsFixed(1)} kg';
  }

  Widget _buildAvatar(String name) {
    final path = _localAvatarPath;
    if (!kIsWeb && path != null && path.isNotEmpty) {
      final file = File(path);
      if (file.existsSync()) {
        return CircleAvatar(
          radius: 30,
          backgroundColor: AppColors.primaryTint,
          backgroundImage: FileImage(file),
        );
      }
    }
    return CircleAvatar(
      radius: 30,
      backgroundColor: AppColors.primaryTint,
      child: Text(
        _initialsFor(name),
        style: const TextStyle(
          fontSize: 19,
          fontWeight: FontWeight.w800,
          color: AppColors.primary,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.appUser;
    final name = user?.displayName?.trim().isNotEmpty == true ? user!.displayName! : 'RecycleX User';
    final email = user?.email.trim().isNotEmpty == true ? user!.email : 'Not provided';
    final phone = user?.phoneNumber?.trim().isNotEmpty == true ? user!.phoneNumber! : 'Not set';
    final role = user?.role ?? AppStrings.roleCustomer;
    final zone = user?.zoneOrSubcity?.trim();
    final isVerified = user?.emailVerified == true || (user?.status ?? 'ACTIVE') == 'ACTIVE';

    final displayAddress = (_localPickupAddress != null && _localPickupAddress!.trim().isNotEmpty)
        ? _localPickupAddress!.trim()
        : (_latestPickupAddress ?? (zone != null && zone.isNotEmpty ? zone : 'Not set'));

    final subtitleParts = <String>[
      _accountTypeLabel(role),
      if (zone != null && zone.isNotEmpty) zone,
    ];

    final navIndex = role == AppStrings.roleCustomer ? 4 : 2;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            // Header
            Container(
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(20, 14, 14, 12),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Profile',
                    style: TextStyle(
                      fontSize: 23,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                      letterSpacing: -0.4,
                    ),
                  ),
                  TextButton(
                    onPressed: _openEditProfile,
                    style: TextButton.styleFrom(
                      foregroundColor: AppColors.primary,
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    ),
                    child: const Text(
                      'Edit profile',
                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: RefreshIndicator(
                onRefresh: _refreshAll,
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(18, 16, 18, 28),
                  children: [
                    // User Information Card
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.border),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x060F172A),
                            blurRadius: 10,
                            offset: Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Row(
                        children: [
                          _buildAvatar(name),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 17,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  subtitleParts.join(' • '),
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: isVerified
                                  ? AppColors.primaryTint
                                  : AppColors.warning.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              isVerified ? 'Verified' : (user?.status ?? 'Pending').replaceAll('_', ' '),
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: isVerified ? AppColors.primary : AppColors.warning,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // Statistics Cards
                    Row(
                      children: [
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: AppColors.border),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Completed pickups',
                                  style: TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  _loadingStats ? '...' : '$_completedCount',
                                  style: const TextStyle(
                                    fontSize: 22,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: AppColors.primaryTint,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: const Color(0xFF7BC797)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Total recycled',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    color: Color(0xFF1F5E3B),
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  _loadingStats ? '...' : _formattedKg(_totalRecycledKg),
                                  style: const TextStyle(
                                    fontSize: 22,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.primary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 22),

                    // Contact & pickup address
                    const Text(
                      'Contact & pickup address',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Column(
                        children: [
                          _contactRow('Email', email),
                          const Divider(height: 1),
                          _contactRow('Phone', phone),
                          const Divider(height: 1),
                          _contactRow('Address', displayAddress),
                          if (user?.companyName != null && user!.companyName!.isNotEmpty) ...[
                            const Divider(height: 1),
                            _contactRow('Company', user.companyName!),
                          ],
                          if (user?.registrationNumber != null &&
                              user!.registrationNumber!.isNotEmpty) ...[
                            const Divider(height: 1),
                            _contactRow('Reg. No.', user.registrationNumber!),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: 22),

                    // Preferences & account
                    const Text(
                      'Preferences & account',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Column(
                        children: [
                          _preferenceRow(
                            title: 'Pickup status alerts',
                            description: 'Notify when a collector is assigned or arrives',
                            value: _pickupStatusAlerts,
                            busy: _loadingPrefs || _savingPickupAlerts,
                            onChanged: _togglePickupStatusAlerts,
                          ),
                          const Divider(height: 1),
                          _preferenceRow(
                            title: 'Weekly pickup reminders',
                            description: 'Remind every Friday morning to schedule',
                            value: _weeklyReminders,
                            busy: _loadingPrefs,
                            onChanged: _toggleWeeklyReminders,
                          ),
                          const Divider(height: 1),
                          InkWell(
                            borderRadius: const BorderRadius.vertical(bottom: Radius.circular(16)),
                            onTap: () async {
                              final confirm = await showConfirmDialog(
                                context,
                                title: 'Sign Out',
                                message: 'Are you sure you want to end your current session?',
                                confirmLabel: 'Sign Out',
                                destructive: true,
                              );
                              if (!confirm || !context.mounted) return;
                              await auth.signOut();
                              if (context.mounted) {
                                Navigator.pushNamedAndRemoveUntil(
                                  context,
                                  Routes.onboarding,
                                  (_) => false,
                                );
                              }
                            },
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
                              child: Row(
                                children: const [
                                  Expanded(
                                    child: Text(
                                      'Sign out',
                                      style: TextStyle(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w600,
                                        color: Color(0xFF991B1B),
                                      ),
                                    ),
                                  ),
                                  Icon(
                                    Icons.logout_rounded,
                                    size: 20,
                                    color: AppColors.error,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: RoleBottomNav(currentIndex: navIndex),
    );
  }

  Widget _contactRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 78,
            child: Text(
              label,
              style: const TextStyle(fontSize: 13.5, color: AppColors.textMuted),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _preferenceRow({
    required String title,
    required String description,
    required bool value,
    required bool busy,
    required ValueChanged<bool> onChanged,
  }) {
    return InkWell(
      onTap: busy ? null : () => onChanged(!value),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    description,
                    style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              width: 24,
              height: 24,
              decoration: BoxDecoration(
                color: value ? AppColors.primary : Colors.white,
                borderRadius: BorderRadius.circular(6),
                border: Border.all(
                  color: value ? AppColors.primary : AppColors.border,
                  width: 1.5,
                ),
              ),
              child: busy
                  ? const Padding(
                      padding: EdgeInsets.all(4),
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: AppColors.primary,
                      ),
                    )
                  : (value
                      ? const Icon(Icons.check_rounded, size: 17, color: Colors.white)
                      : null),
            ),
          ],
        ),
      ),
    );
  }
}
