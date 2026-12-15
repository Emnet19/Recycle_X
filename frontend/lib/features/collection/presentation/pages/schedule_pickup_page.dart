import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../components/customer_bottom_nav.dart';
import '../../../../core/utils/location_service.dart';
import '../../services/collection_service.dart';
import '../../models/pickup_model.dart';

class SchedulePickupPage extends StatefulWidget {
  const SchedulePickupPage({super.key});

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
  String _type = 'SCHEDULED';
  DateTime? _scheduledDate;
  TimeOfDay? _scheduledTime;
  bool _submitting = false;
  bool _loadingList = true;
  bool _locating = false;
  double? _lat;
  double? _lng;
  List<PickupModel> _myPickups = [];

  static const _categoryOptions = ['plastic', 'paper', 'metal', 'organic', 'electronic'];

  @override
  void initState() {
    super.initState();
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
    setState(() => _loadingList = true);
    try {
      final items = await CollectionService.myPickups();
      if (!mounted) return;
      setState(() => _myPickups = items);
    } catch (e) {
      if (!mounted) return;
      _snack(_err(e), error: true);
    } finally {
      if (mounted) setState(() => _loadingList = false);
    }
  }

  String _err(Object e) => e.toString().replaceFirst('ApiException(', '').replaceFirst(')', '').replaceFirst(RegExp(r'^\d+:\s*'), '');

  void _snack(String msg, {bool error = false}) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg), backgroundColor: error ? Colors.red.shade700 : AppColors.greenText));
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final date = await showDatePicker(context: context, initialDate: now, firstDate: now, lastDate: now.add(const Duration(days: 90)));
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
        // try to infer subcity from readable address
        final parts = addr.split(',').map((e) => e.trim()).toList();
        if (_subcityController.text.trim().isEmpty) {
          final sub = parts.firstWhere((p) => p.toLowerCase().contains('sub-city') || p.toLowerCase().contains('subcity'), orElse: () => parts.length > 1 ? parts[1] : '');
          _subcityController.text = sub;
        }
      });
      _snack('Location captured.');
    } catch (e) {
      _snack(_err(e), error: true);
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _submit() async {
    if (_categories.isEmpty) { _snack('Select at least one waste category.', error: true); return; }
    if (_scheduledDate == null || _scheduledTime == null) { _snack('Pick a scheduled date and time.', error: true); return; }
    final street = _streetController.text.trim();
    final subcity = _subcityController.text.trim();
    if (street.length < 2 || subcity.length < 2) { _snack('Street and subcity are required.', error: true); return; }

    final scheduled = DateTime(_scheduledDate!.year, _scheduledDate!.month, _scheduledDate!.day, _scheduledTime!.hour, _scheduledTime!.minute);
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
      setState(() { _categories.clear(); _scheduledDate = null; _scheduledTime = null; });
      await _loadMyPickups();
    } catch (e) {
      _snack(_err(e), error: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _cancelPickup(PickupModel p) async {
    try {
      await CollectionService.cancelMyPickup(p.id);
      _snack('Pickup cancelled.');
      await _loadMyPickups();
    } catch (e) {
      _snack(_err(e), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Schedule Pickup', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.w700)), backgroundColor: AppColors.surface, elevation: 0, iconTheme: const IconThemeData(color: AppColors.greenText)),
      body: RefreshIndicator(
        onRefresh: _loadMyPickups,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            _card(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('New Pickup Request', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
              const SizedBox(height: 12),
              const Text('Pickup type', style: TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              Wrap(spacing: 8, children: [
                ChoiceChip(label: const Text('Scheduled'), selected: _type == 'SCHEDULED', selectedColor: AppColors.buttonGreen, onSelected: (_) => setState(() => _type = 'SCHEDULED')),
                ChoiceChip(label: const Text('Emergency'), selected: _type == 'EMERGENCY', selectedColor: AppColors.buttonGreen, onSelected: (_) => setState(() => _type = 'EMERGENCY')),
              ]),
              const SizedBox(height: 12),
              const Text('Waste categories', style: TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              Wrap(spacing: 8, runSpacing: 4, children: _categoryOptions.map((c) {
                final sel = _categories.contains(c);
                return FilterChip(label: Text(c[0].toUpperCase() + c.substring(1)), selected: sel, selectedColor: AppColors.primaryTint, onSelected: (v) => setState(() => v ? _categories.add(c) : _categories.remove(c)));
              }).toList()),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(child: OutlinedButton.icon(onPressed: _pickDate, icon: const Icon(Icons.calendar_today, size: 16), label: Text(_scheduledDate == null ? 'Pick date' : '${_scheduledDate!.year}-${_scheduledDate!.month.toString().padLeft(2,'0')}-${_scheduledDate!.day.toString().padLeft(2,'0')}'))),
                const SizedBox(width: 8),
                Expanded(child: OutlinedButton.icon(onPressed: _pickTime, icon: const Icon(Icons.access_time, size: 16), label: Text(_scheduledTime == null ? 'Pick time' : _scheduledTime!.format(context)))),
              ]),
              const SizedBox(height: 12),
              _input(_streetController, 'Street / address line', icon: Icons.location_on_outlined),
              const SizedBox(height: 10),
              _input(_subcityController, 'Subcity (service area)', icon: Icons.map_outlined),
              const SizedBox(height: 10),
              _input(_kebeleController, 'Kebele (optional)', icon: Icons.apartment_outlined),
              const SizedBox(height: 10),
              _input(_weightController, 'Estimated weight kg (optional)', icon: Icons.scale_outlined, keyboard: TextInputType.number),
              const SizedBox(height: 10),
              _input(_notesController, 'Notes (optional)', icon: Icons.notes_outlined, maxLines: 2),
              const SizedBox(height: 8),
              Align(alignment: Alignment.centerLeft, child: TextButton.icon(onPressed: _locating ? null : _useCurrentLocation, icon: _locating ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.my_location, size: 16), label: const Text('Use current location'))),
              const SizedBox(height: 6),
              SizedBox(width: double.infinity, height: 48, child: ElevatedButton(
                onPressed: _submitting ? null : _submit,
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.buttonGreen, foregroundColor: AppColors.buttonText, elevation: 0, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
                child: _submitting ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.buttonText)) : const Text('Submit Pickup Request', style: TextStyle(fontWeight: FontWeight.w700)),
              )),
            ])),
            const SizedBox(height: 20),
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              const Text('My Pickup Requests', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
              IconButton(onPressed: _loadMyPickups, icon: const Icon(Icons.refresh, color: AppColors.greenText)),
            ]),
            if (_loadingList)
              const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))
            else if (_myPickups.isEmpty)
              _card(const Text('No pickup requests yet.', style: TextStyle(color: AppColors.textSecondary)))
            else
              ..._myPickups.map((p) => _pickupCard(p)),
          ],
        ),
      ),
      bottomNavigationBar: const CustomerBottomNav(currentIndex: 1),
    );
  }

  Widget _pickupCard(PickupModel p) {
    final canCancel = const ['PENDING', 'ASSIGNED', 'ACCEPTED'].contains(p.status);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.border)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(p.categoryLabel.isEmpty ? 'Pickup' : p.categoryLabel, style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.textPrimary))),
          _statusChip(p.status),
        ]),
        const SizedBox(height: 6),
        Text(p.addressLabel, style: const TextStyle(fontSize: 13, color: AppColors.textSecondary)),
        const SizedBox(height: 4),
        Text('${p.type} • ${_fmtDate(p.scheduledDate)}', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        if (p.collectorName != null) Text('Collector: ${p.collectorName}', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        if (canCancel) Align(alignment: Alignment.centerRight, child: TextButton(onPressed: () => _cancelPickup(p), child: const Text('Cancel', style: TextStyle(color: Colors.red)))) ,
      ]),
    );
  }

  static String _fmtDate(DateTime? d) {
    if (d == null) return '-';
    final local = d.toLocal();
    return '${local.year}-${local.month.toString().padLeft(2,'0')}-${local.day.toString().padLeft(2,'0')} ${local.hour.toString().padLeft(2,'0')}:${local.minute.toString().padLeft(2,'0')}';
  }

  Widget _statusChip(String status) {
    Color bg = const Color(0xFFE2E8F0); Color fg = const Color(0xFF334155);
    if (status == 'COMPLETED') { bg = const Color(0xFFDCFCE7); fg = const Color(0xFF166534); }
    else if (status == 'PENDING') { bg = const Color(0xFFFEF9C3); fg = const Color(0xFF854D0E); }
    else if (status == 'CANCELLED' || status == 'REJECTED') { bg = const Color(0xFFFEE2E2); fg = const Color(0xFF991B1B); }
    else if (status == 'IN_PROGRESS' || status == 'ACCEPTED' || status == 'ASSIGNED') { bg = const Color(0xFFDBEAFE); fg = const Color(0xFF1D4ED8); }
    return Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4), decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)), child: Text(status, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg)));
  }

  Widget _card(Widget child) => Container(width: double.infinity, padding: const EdgeInsets.all(16), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.border)), child: child);
  Widget _input(TextEditingController c, String label, {IconData? icon, TextInputType? keyboard, int maxLines = 1}) => TextField(controller: c, keyboardType: keyboard, maxLines: maxLines, decoration: InputDecoration(labelText: label, prefixIcon: icon == null ? null : Icon(icon, color: AppColors.greenText), border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)), isDense: true));
}
