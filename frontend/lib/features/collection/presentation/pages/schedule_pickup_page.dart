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
  final _weightController = TextEditingController(text: '8');
  final _descriptionController = TextEditingController();

  final Set<String> _categories = {};
  late String _type;
  DateTime? _scheduledDate;
  TimeOfDay? _scheduledTime;
  TimeOfDay? _scheduledEndTime;
  bool _submitting = false;
  bool _loadingList = true;
  bool _locating = false;
  bool _showCreateForm = true;
  String? _listError;
  String _statusFilter = 'ALL';
  double? _lat;
  double? _lng;
  double _estimatedWeight = 8.0;
  List<PickupModel> _myPickups = [];

  @override
  void initState() {
    super.initState();
    _type = widget.initialType;
    _estimatedWeight = 8.0;
    _weightController.text = '8';
    _loadMyPickups();
  }

  @override
  void dispose() {
    _streetController.dispose();
    _subcityController.dispose();
    _kebeleController.dispose();
    _notesController.dispose();
    _weightController.dispose();
    _descriptionController.dispose();
    super.dispose();
  }

  void _incrementWeight() {
    setState(() {
      _estimatedWeight += 1;
      _weightController.text = _estimatedWeight.toStringAsFixed(0);
    });
  }

  void _decrementWeight() {
    setState(() {
      if (_estimatedWeight > 1) {
        _estimatedWeight -= 1;
        _weightController.text = _estimatedWeight.toStringAsFixed(0);
      }
    });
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

  static const List<({String label, int startHour, int startMinute, int endHour, int endMinute})>
      _presetWindows = [
    (label: '8:00 AM - 11:00 AM', startHour: 8, startMinute: 0, endHour: 11, endMinute: 0),
    (label: '10:00 AM - 1:00 PM', startHour: 10, startMinute: 0, endHour: 13, endMinute: 0),
    (label: '1:00 PM - 4:00 PM', startHour: 13, startMinute: 0, endHour: 16, endMinute: 0),
    (label: '4:00 PM - 7:00 PM', startHour: 16, startMinute: 0, endHour: 19, endMinute: 0),
  ];

  Future<void> _pickTime() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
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
              const Text(
                'Select pickup time window',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Choose a preferred arrival window or set a custom time.',
                style: TextStyle(fontSize: 13, color: AppColors.textMuted),
              ),
              const SizedBox(height: 16),
              LayoutBuilder(
                builder: (context, constraints) {
                  final useSingleCol = constraints.maxWidth < 300;
                  final itemWidth = useSingleCol
                      ? constraints.maxWidth
                      : (constraints.maxWidth - 10) / 2;
                  return Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    children: _presetWindows.map((win) {
                      final isSelected = _scheduledTime != null &&
                          _scheduledTime!.hour == win.startHour &&
                          _scheduledTime!.minute == win.startMinute &&
                          _scheduledEndTime?.hour == win.endHour &&
                          _scheduledEndTime?.minute == win.endMinute;
                      return SizedBox(
                        width: itemWidth,
                        height: 48,
                        child: OutlinedButton(
                          onPressed: () {
                            setState(() {
                              _scheduledTime =
                                  TimeOfDay(hour: win.startHour, minute: win.startMinute);
                              _scheduledEndTime =
                                  TimeOfDay(hour: win.endHour, minute: win.endMinute);
                            });
                            Navigator.pop(ctx);
                          },
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            backgroundColor: isSelected ? AppColors.primaryTint : Colors.white,
                            side: BorderSide(
                              color: isSelected ? AppColors.primary : AppColors.border,
                              width: isSelected ? 1.5 : 1,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              win.label,
                              maxLines: 1,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                                color: isSelected ? AppColors.primary : AppColors.textPrimary,
                              ),
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  );
                },
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: () async {
                  Navigator.pop(ctx);
                  final time = await showTimePicker(
                    context: context,
                    initialTime: _scheduledTime ?? const TimeOfDay(hour: 13, minute: 0),
                  );
                  if (time != null && mounted) {
                    setState(() {
                      _scheduledTime = time;
                      final endHour = (time.hour + 3) % 24;
                      _scheduledEndTime = TimeOfDay(hour: endHour, minute: time.minute);
                    });
                  }
                },
                icon: const Icon(Icons.schedule_outlined, size: 18, color: AppColors.primary),
                label: const Text(
                  'Pick custom time',
                  style: TextStyle(color: AppColors.primary, fontWeight: FontWeight.w600),
                ),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 46),
                  side: const BorderSide(color: AppColors.primary),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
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
      if (Navigator.canPop(context)) {
        Navigator.pop(context, true);
        return;
      }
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
    if (!_showCreateForm) {
      // Show the pickup list view (original functionality)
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
          onPressed: () => setState(() => _showCreateForm = true),
          backgroundColor: AppColors.primary,
          foregroundColor: Colors.white,
          icon: const Icon(Icons.add),
          label: const Text('New Request'),
        ),
        body: RefreshIndicator(
          onRefresh: _loadMyPickups,
          child: ListView(
            padding: responsivePagePadding(context, bottom: 88),
            children: [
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

    // New Request Pickup Form - Redesigned UI matching screenshot
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: AppColors.textPrimary),
          onPressed: () {
            if (Navigator.canPop(context)) {
              Navigator.pop(context);
            } else {
              setState(() => _showCreateForm = false);
            }
          },
        ),
        title: const Text('Request pickup', style: TextStyle(color: AppColors.textPrimary, fontSize: 18, fontWeight: FontWeight.w600)),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Waste category
            const Text(
              'Waste category',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                _wasteCategoryChip('Plastic & PET', 'plastic', Icons.recycling_outlined),
                _wasteCategoryChip('Paper & Box', 'paper', Icons.inventory_2_outlined),
                _wasteCategoryChip('Glass & Metal', 'metal', Icons.delete_outline),
                _wasteCategoryChip('Organic', 'organic', Icons.eco_outlined),
              ],
            ),
            
            const SizedBox(height: 24),
            
            // Waste description
            const Text(
              'Waste description',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _descriptionController,
              decoration: InputDecoration(
                hintText: 'e.g., 3 sacks of rinsed plastic bottles',
                hintStyle: const TextStyle(color: AppColors.textMuted, fontSize: 14),
                filled: true,
                fillColor: Colors.white,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: AppColors.primary, width: 2),
                ),
                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              ),
            ),
            
            const SizedBox(height: 24),
            
            // Estimated quantity
            const Text(
              'Estimated quantity',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 6),
            const Text(
              'Approximate weight in kg',
              style: TextStyle(fontSize: 12, color: AppColors.textMuted),
            ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  IconButton(
                    onPressed: _decrementWeight,
                    icon: Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: AppColors.background,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Icon(Icons.remove, size: 20, color: AppColors.textPrimary),
                    ),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                  Text(
                    '${_estimatedWeight.toStringAsFixed(0)} kg',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
                  ),
                  IconButton(
                    onPressed: _incrementWeight,
                    icon: Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: AppColors.background,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Icon(Icons.add, size: 20, color: AppColors.textPrimary),
                    ),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                ],
              ),
            ),
            
            const SizedBox(height: 24),
            
            // Collection address
            const Text(
              'Collection address',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 10),
            InkWell(
              onTap: _locating ? null : _useCurrentLocation,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.border),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.location_on_outlined, color: AppColors.primary, size: 20),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        _streetController.text.isEmpty && _subcityController.text.isEmpty
                            ? 'Bole Sub-city, Woreda 03, House 412'
                            : '${_streetController.text}, ${_subcityController.text}${_kebeleController.text.isEmpty ? '' : ', ${_kebeleController.text}'}',
                        style: const TextStyle(fontSize: 14, color: AppColors.textPrimary),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            
            const SizedBox(height: 24),
            
            // Preferred date and Time window
            LayoutBuilder(
              builder: (context, constraints) {
                final stackVertically = constraints.maxWidth < 310;
                final dateText = _scheduledDate == null
                    ? '12/18/2026'
                    : '${_scheduledDate!.month}/${_scheduledDate!.day}/${_scheduledDate!.year}';
                final timeText = _scheduledTime == null
                    ? '1:00 PM - 4:00 PM'
                    : '${_scheduledTime!.format(context)} - ${_scheduledEndTime?.format(context) ?? ''}';

                final dateField = _buildPickerField(
                  label: 'Preferred date',
                  value: dateText,
                  isSelected: _scheduledDate != null,
                  icon: Icons.calendar_today_outlined,
                  onTap: _pickDate,
                );

                final timeField = _buildPickerField(
                  label: 'Time window',
                  value: timeText,
                  isSelected: _scheduledTime != null,
                  icon: Icons.keyboard_arrow_down_rounded,
                  onTap: _pickTime,
                );

                if (stackVertically) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      dateField,
                      const SizedBox(height: 12),
                      timeField,
                    ],
                  );
                }

                return Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(child: dateField),
                    const SizedBox(width: 12),
                    Expanded(child: timeField),
                  ],
                );
              },
            ),
            
            const SizedBox(height: 24),
            
            // Additional instructions
            const Text(
              'Additional instructions',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _notesController,
              maxLines: 3,
              decoration: InputDecoration(
                hintText: 'Gate code, landmark, or where bags are placed...',
                hintStyle: const TextStyle(color: AppColors.textMuted, fontSize: 14),
                filled: true,
                fillColor: Colors.white,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: AppColors.primary, width: 2),
                ),
                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              ),
            ),
            
            const SizedBox(height: 32),
            
            // Submit button
            SizedBox(
              width: double.infinity,
              height: 54,
              child: ElevatedButton(
                onPressed: _submitting ? null : _submit,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: _submitting
                    ? const SizedBox(
                        width: 24,
                        height: 24,
                        child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                      )
                    : const Text(
                        'Submit pickup request',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                      ),
              ),
            ),
            
            const SizedBox(height: 20),
          ],
        ),
      ),
    );
  }

  Widget _buildPickerField({
    required String label,
    required String value,
    required bool isSelected,
    required IconData icon,
    required VoidCallback onTap,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: AppColors.textPrimary,
          ),
        ),
        const SizedBox(height: 10),
        Material(
          color: isSelected ? AppColors.primaryTint.withValues(alpha: 0.45) : Colors.white,
          borderRadius: BorderRadius.circular(12),
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(12),
            child: Container(
              height: 50,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: isSelected ? AppColors.primary : AppColors.border,
                  width: isSelected ? 1.4 : 1,
                ),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Expanded(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(
                        value,
                        maxLines: 1,
                        softWrap: false,
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: isSelected ? FontWeight.w600 : FontWeight.w400,
                          color: isSelected ? AppColors.textPrimary : AppColors.textMuted,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    width: 20,
                    height: 20,
                    child: Center(
                      child: Icon(
                        icon,
                        size: 18,
                        color: isSelected ? AppColors.primary : AppColors.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _wasteCategoryChip(String label, String categoryKey, IconData icon) {
    final isSelected = _categories.contains(categoryKey);
    return InkWell(
      onTap: () {
        setState(() {
          if (isSelected) {
            _categories.remove(categoryKey);
          } else {
            _categories.add(categoryKey);
          }
        });
      },
      borderRadius: BorderRadius.circular(10),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFFE8F5E9) : Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: isSelected ? AppColors.primary : AppColors.border,
            width: isSelected ? 1.5 : 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 18, color: isSelected ? AppColors.primary : AppColors.textSecondary),
            const SizedBox(width: 8),
            Text(
              label,
              style: TextStyle(
                fontSize: 14,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                color: isSelected ? AppColors.primary : AppColors.textPrimary,
              ),
            ),
          ],
        ),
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
