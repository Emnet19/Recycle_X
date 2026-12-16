import 'package:flutter/material.dart';
import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/utils/location_service.dart';
import '../../services/collection_service.dart';

/// Dedicated Emergency Pickup screen backed by `POST /api/v1/collections` with `type: EMERGENCY`.
class EmergencyPickupPage extends StatefulWidget {
  const EmergencyPickupPage({super.key});

  @override
  State<EmergencyPickupPage> createState() => _EmergencyPickupPageState();
}

class _EmergencyPickupPageState extends State<EmergencyPickupPage> {
  final _streetController = TextEditingController();
  final _subcityController = TextEditingController();
  final _kebeleController = TextEditingController();
  final _notesController = TextEditingController();
  final Set<String> _categories = {'plastic'};
  bool _submitting = false;
  bool _locating = false;
  double? _lat;
  double? _lng;

  static const _categoryOptions = ['plastic', 'paper', 'metal', 'organic', 'electronic'];

  @override
  void dispose() {
    _streetController.dispose();
    _subcityController.dispose();
    _kebeleController.dispose();
    _notesController.dispose();
    super.dispose();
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
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyApiError(e)), backgroundColor: AppColors.error),
        );
      }
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _submit() async {
    if (_categories.isEmpty) {
      _showSnack('Select at least one waste category.', error: true);
      return;
    }
    if (_streetController.text.trim().length < 2 || _subcityController.text.trim().length < 2) {
      _showSnack('Street and subcity are required.', error: true);
      return;
    }

    setState(() => _submitting = true);
    try {
      await CollectionService.createPickup(
        type: 'EMERGENCY',
        categories: _categories.toList(),
        scheduledDate: DateTime.now().add(const Duration(hours: 1)),
        street: _streetController.text.trim(),
        subcity: _subcityController.text.trim(),
        kebele: _kebeleController.text.trim().isEmpty ? null : _kebeleController.text.trim(),
        notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
        lat: _lat,
        lng: _lng,
      );
      if (!mounted) return;
      _showSnack('Emergency pickup request submitted.');
      Navigator.pop(context, true);
    } catch (e) {
      if (mounted) _showSnack(friendlyApiError(e), error: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _showSnack(String msg, {bool error = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: error ? AppColors.error : AppColors.primary),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Emergency Pickup')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SectionCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.warning_amber_rounded, color: AppColors.warning, size: 22),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Urgent Waste Dispatch Request',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                const Text(
                  'Submits an EMERGENCY pickup request prioritized for dispatch in your subcity.',
                  style: TextStyle(fontSize: 13, color: AppColors.textSecondary, height: 1.4),
                ),
                const SizedBox(height: 16),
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
                      onSelected: (v) =>
                          setState(() => v ? _categories.add(c) : _categories.remove(c)),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _streetController,
                  decoration: const InputDecoration(labelText: 'Street / Address Line'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _subcityController,
                  decoration: const InputDecoration(labelText: 'Subcity'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _kebeleController,
                  decoration: const InputDecoration(labelText: 'Kebele / Woreda (Optional)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _notesController,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Situation Details (Optional)'),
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
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _submitting ? null : _submit,
                    style: ElevatedButton.styleFrom(backgroundColor: AppColors.warning),
                    child: _submitting
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : const Text('Submit Emergency Request'),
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
