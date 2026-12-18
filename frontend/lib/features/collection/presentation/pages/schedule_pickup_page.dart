import 'package:flutter/material.dart';
import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/utils/location_service.dart';
import '../../models/pickup_model.dart';
import '../../services/collection_service.dart';

class SchedulePickupPage extends StatefulWidget {
  final String initialType;

  const SchedulePickupPage({super.key, this.initialType = 'SCHEDULED'});

  @override
  State<SchedulePickupPage> createState() => _SchedulePickupPageState();
}

class _SchedulePickupPageState extends State<SchedulePickupPage> {
  final _streetController = TextEditingController();
  final _subcityController = TextEditingController();
  final _kebeleController = TextEditingController();
  final _notesController = TextEditingController();
  final _weightController = TextEditingController();

  final Set<String> _categories = {};
  late String _type;
  DateTime? _scheduledDate;
  TimeOfDay? _scheduledTime;
  bool _submitting = false;
  bool _loadingList = true;
  bool _locating = false;
  bool _showCreateForm = false;
  String? _listError;
  String _statusFilter = 'ALL';
  double? _lat;
  double? _lng;
  List<PickupModel> _myPickups = [];

  static const _categoryOptions = ['plastic', 'paper', 'metal', 'organic', 'electronic'];

  @override
  void initState() {
    super.initState();
    _type = widget.initialType;
    _loadMyPickups();
  }

  @override
  void dispose() {
    _streetController.dispose();
    _subcityController.dispose();
    _kebeleController.dispose();
    _notesController.dispose();
    _weightController.dispose();
    super.dispose();
  }

  Future<void> _loadMyPickups() async {
    setState(() {
      _loadingList = true;
      _listError = null;
    });
    try {
      final items = await CollectionService.myPickups();
      if (!mounted) return;
      setState(() => _myPickups = items);
    } catch (e) {
      if (!mounted) return;
      setState(() => _listError = friendlyApiError(e));
    } finally {
      if (mounted) setState(() => _loadingList = false);
    }
  }

  void _snack(String msg, {bool error = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: error ? AppColors.error : AppColors.primary),
    );
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: now,
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
    );
    if (date != null) setState(() => _scheduledDate = date);
  }

  Future<void> _pickTime() async {
    final time = await showTimePicker(context: context, initialTime: TimeOfDay.now());
    if (time != null) setState(() => _scheduledTime = time);
  }

  Future<void> _useCurrentLocation() async {
    setState(() => _locating = true);
    try {
      final pos = await LocationService.getCurrentLocation();
      final addr = await LocationService.getAddressFromCoordinates(pos.latitude, pos.longitude);
      if (!mounted) return;
      setState(() {
        _lat = pos.latitude;
        _lng = pos.longitude;
        if (_streetController.text.trim().isEmpty) {
          _streetController.text = addr.split(',').first.trim();
        }
        final parts = addr.split(',').map((e) => e.trim()).toList();
        if (_subcityController.text.trim().isEmpty && parts.length > 1) {
          _subcityController.text = parts[1];
        }
      });
      _snack('Location captured.');
    } catch (e) {
      _snack(friendlyApiError(e), error: true);
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _submit() async {
    if (_categories.isEmpty) {
      _snack('Select at least one waste category.', error: true);
      return;
    }
    if (_scheduledDate == null || _scheduledTime == null) {
      _snack('Choose a scheduled date and time.', error: true);
      return;
    }
    final street = _streetController.text.trim();
    final subcity = _subcityController.text.trim();
    if (street.length < 2 || subcity.length < 2) {
      _snack('Street and subcity are required.', error: true);
      return;
    }

    final scheduled = DateTime(
      _scheduledDate!.year,
      _scheduledDate!.month,
      _scheduledDate!.day,
      _scheduledTime!.hour,
      _scheduledTime!.minute,
    );
    final weight = double.tryParse(_weightController.text.trim());

    setState(() => _submitting = true);
    try {
      await CollectionService.createPickup(
        type: _type,
        categories: _categories.toList(),
        scheduledDate: scheduled,
        street: street,
        subcity: subcity,
        kebele: _kebeleController.text.trim().isEmpty ? null : _kebeleController.text.trim(),
        estimatedWeightKg: weight,
        notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
        lat: _lat,
        lng: _lng,
      );
      if (!mounted) return;
      _snack('Pickup request submitted.');
      _notesController.clear();
      _weightController.clear();
      setState(() {
        _categories.clear();
        _scheduledDate = null;
        _scheduledTime = null;
        _showCreateForm = false;
      });
      await _loadMyPickups();
    } catch (e) {
      _snack(friendlyApiError(e), error: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _cancelPickup(PickupModel p) async {
    final ok = await showConfirmDialog(
      context,
      title: 'Cancel Pickup Request',
      message: 'Are you sure you want to cancel this ${p.categoryLabel.toLowerCase()} pickup?',
      confirmLabel: 'Cancel Request',
      destructive: true,
    );
    if (!ok) return;

    try {
      await CollectionService.cancelMyPickup(p.id);
      if (!mounted) return;
      _snack('Pickup request cancelled.');
      await _loadMyPickups();
    } catch (e) {
      if (mounted) _snack(friendlyApiError(e), error: true);
    }
  }

  List<PickupModel> get _filteredPickups {
    if (_statusFilter == 'ALL') return _myPickups;
    if (_statusFilter == 'ACTIVE') {
      return _myPickups
          .where((p) => const ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].contains(p.status))
          .toList();
    }
    return _myPickups.where((p) => p.status == _statusFilter).toList();
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _filteredPickups;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('My Pickups'),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: _loadMyPickups,
            icon: const Icon(Icons.refresh_rounded, color: AppColors.textSecondary),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => setState(() => _showCreateForm = !_showCreateForm),
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        icon: Icon(_showCreateForm ? Icons.close : Icons.add),
        label: Text(_showCreateForm ? 'Close Form' : 'New Request'),
      ),
      body: RefreshIndicator(
        onRefresh: _loadMyPickups,
        child: ListView(
          padding: responsivePagePadding(context, bottom: 88),
          children: [
            if (_showCreateForm) ...[
              _buildCreateForm(),
              const SizedBox(height: 18),
            ],
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _filterChip('ALL', 'All (${_myPickups.length})'),
                  _filterChip('PENDING', 'Pending'),
                  _filterChip('ACTIVE', 'In Progress'),
                  _filterChip('COMPLETED', 'Completed'),
                  _filterChip('CANCELLED', 'Cancelled'),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_loadingList)
              const LoadingStateView(message: 'Loading your pickups...')
            else if (_listError != null)
              ErrorStateView(message: _listError!, onRetry: _loadMyPickups)
            else if (filtered.isEmpty)
              EmptyStateView(
                icon: Icons.inbox_outlined,
                title: _myPickups.isEmpty ? 'No pickup requests yet' : 'No matching requests',
                subtitle: _myPickups.isEmpty
                    ? 'Tap "New Request" below to schedule your first pickup.'
                    : 'Try selecting another status filter.',
                action: _myPickups.isEmpty
                    ? ElevatedButton(
                        onPressed: () => setState(() => _showCreateForm = true),
                        child: const Text('Create Pickup Request'),
                      )
                    : null,
              )
            else
              ...filtered.map((p) {
                final canCancel = const ['PENDING', 'ASSIGNED', 'ACCEPTED'].contains(p.status);
                return PickupSummaryCard(
                  pickup: p,
                  actions: canCancel
                      ? [
                          OutlinedButton.icon(
                            onPressed: () => _cancelPickup(p),
                            icon: const Icon(Icons.close, size: 16, color: AppColors.error),
                            label: const Text('Cancel Request',
                                style: TextStyle(color: AppColors.error)),
                            style: OutlinedButton.styleFrom(
                              side: BorderSide(color: AppColors.error.withValues(alpha: 0.4)),
                            ),
                          ),
                        ]
                      : const [],
                );
              }),
          ],
        ),
      ),
      bottomNavigationBar: const RoleBottomNav(currentIndex: 1),
    );
  }

  Widget _buildCreateForm() {
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'New Pickup Request',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.textPrimary),
          ),
          const SizedBox(height: 12),
          const Text('Pickup Type', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Scheduled'),
                selected: _type == 'SCHEDULED',
                selectedColor: AppColors.primaryTint,
                onSelected: (_) => setState(() => _type = 'SCHEDULED'),
              ),
              ChoiceChip(
                label: const Text('Emergency'),
                selected: _type == 'EMERGENCY',
                selectedColor: const Color(0xFFFFEDD5),
                onSelected: (_) => setState(() => _type = 'EMERGENCY'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Text('Waste Categories',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: _categoryOptions.map((c) {
              final sel = _categories.contains(c);
              return FilterChip(
                label: Text(c[0].toUpperCase() + c.substring(1)),
                selected: sel,
                selectedColor: AppColors.primaryTint,
                onSelected: (v) => setState(() => v ? _categories.add(c) : _categories.remove(c)),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          LayoutBuilder(
            builder: (context, constraints) {
              final dateButton = OutlinedButton.icon(
                onPressed: _pickDate,
                icon: const Icon(Icons.calendar_today, size: 16),
                label: Text(
                  _scheduledDate == null
                      ? 'Pick date'
                      : '${_scheduledDate!.year}-${_scheduledDate!.month.toString().padLeft(2, '0')}-${_scheduledDate!.day.toString().padLeft(2, '0')}',
                  overflow: TextOverflow.ellipsis,
                ),
              );
              final timeButton = OutlinedButton.icon(
                onPressed: _pickTime,
                icon: const Icon(Icons.access_time, size: 16),
                label: Text(
                  _scheduledTime == null ? 'Pick time' : _scheduledTime!.format(context),
                  overflow: TextOverflow.ellipsis,
                ),
              );
              if (constraints.maxWidth < 360) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [dateButton, const SizedBox(height: 8), timeButton],
                );
              }
              return Row(
                children: [
                  Expanded(child: dateButton),
                  const SizedBox(width: 8),
                  Expanded(child: timeButton),
                ],
              );
            },
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _streetController,
            decoration: const InputDecoration(labelText: 'Street / Address Line'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _subcityController,
            decoration: const InputDecoration(labelText: 'Subcity (Service Area)'),
          ),
          const SizedBox(height: 10),
          LayoutBuilder(
            builder: (context, constraints) {
              final kebele = TextField(
                controller: _kebeleController,
                decoration: const InputDecoration(labelText: 'Kebele / Woreda (Optional)'),
              );
              final weight = TextField(
                controller: _weightController,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Est. Weight (kg)'),
              );
              if (constraints.maxWidth < 360) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [kebele, const SizedBox(height: 10), weight],
                );
              }
              return Row(
                children: [Expanded(child: kebele), const SizedBox(width: 10), Expanded(child: weight)],
              );
            },
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _notesController,
            maxLines: 2,
            decoration: const InputDecoration(labelText: 'Instructions / Notes (Optional)'),
          ),
          const SizedBox(height: 8),
          TextButton.icon(
            onPressed: _locating ? null : _useCurrentLocation,
            icon: _locating
                ? const SizedBox(
                    width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.my_location, size: 16),
            label: const Text('Use current GPS location'),
          ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _submitting ? null : _submit,
              child: _submitting
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Submit Pickup Request'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _filterChip(String key, String label) {
    final selected = _statusFilter == key;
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
        onSelected: (_) => setState(() => _statusFilter = key),
      ),
    );
  }
}
