import 'package:flutter/material.dart';
import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../collection/models/pickup_model.dart';
import '../../../collection/services/collection_service.dart';

/// Builds permitted collector actions based on the pickup's current status
/// (`ASSIGNED` -> `ACCEPTED` / `REJECTED`, `ACCEPTED` -> `IN_PROGRESS`, `IN_PROGRESS` -> `COMPLETED`).
List<Widget> buildCollectorActions(
  BuildContext context,
  PickupModel pickup, {
  required Future<void> Function() onUpdated,
}) {
  Future<void> applyStatus(String nextStatus, {double? weight, String? note}) async {
    try {
      await CollectionService.updateAssignedStatus(
        pickup.id,
        status: nextStatus,
        actualWeightKg: weight,
        note: note,
      );
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Pickup marked as ${nextStatus.replaceAll('_', ' ')}.'),
          backgroundColor: AppColors.primary,
        ),
      );
      await onUpdated();
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(friendlyApiError(e)), backgroundColor: AppColors.error),
      );
    }
  }

  Future<void> handleReject() async {
    final confirmed = await showConfirmDialog(
      context,
      title: 'Decline Assignment',
      message: 'Are you sure you want to reject this pickup assignment? It will return to dispatch.',
      confirmLabel: 'Reject',
      destructive: true,
    );
    if (confirmed) {
      await applyStatus('REJECTED', note: 'Declined by collector');
    }
  }

  Future<void> handleComplete() async {
    final weightCtrl = TextEditingController(
      text: pickup.estimatedWeightKg?.toString() ?? '',
    );
    final noteCtrl = TextEditingController();

    final result = await showDialog<({double? weight, String? note})>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Complete Collection', style: TextStyle(fontWeight: FontWeight.w700)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Enter the measured recyclable weight (kg) and an optional completion note.',
              style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: weightCtrl,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: const InputDecoration(labelText: 'Actual Weight (kg)'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: noteCtrl,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'Completion Note (Optional)'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () {
              final w = double.tryParse(weightCtrl.text.trim());
              final n = noteCtrl.text.trim();
              Navigator.pop(ctx, (weight: w, note: n.isEmpty ? null : n));
            },
            child: const Text('Mark Completed'),
          ),
        ],
      ),
    );

    weightCtrl.dispose();
    noteCtrl.dispose();

    if (result != null) {
      await applyStatus('COMPLETED', weight: result.weight, note: result.note);
    }
  }

  switch (pickup.status) {
    case 'ASSIGNED':
      return [
        ElevatedButton.icon(
          onPressed: () => applyStatus('ACCEPTED'),
          icon: const Icon(Icons.check_rounded, size: 16),
          label: const Text('Accept'),
          style: ElevatedButton.styleFrom(minimumSize: const Size(0, 38)),
        ),
        OutlinedButton.icon(
          onPressed: handleReject,
          icon: const Icon(Icons.close_rounded, size: 16, color: AppColors.error),
          label: const Text('Reject', style: TextStyle(color: AppColors.error)),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(0, 38),
            side: BorderSide(color: AppColors.error.withValues(alpha: 0.4)),
          ),
        ),
      ];
    case 'ACCEPTED':
      return [
        ElevatedButton.icon(
          onPressed: () => applyStatus('IN_PROGRESS'),
          icon: const Icon(Icons.play_arrow_rounded, size: 18),
          label: const Text('Start Collection'),
          style: ElevatedButton.styleFrom(minimumSize: const Size(0, 38)),
        ),
      ];
    case 'IN_PROGRESS':
      return [
        ElevatedButton.icon(
          onPressed: handleComplete,
          icon: const Icon(Icons.task_alt_rounded, size: 16),
          label: const Text('Complete Pickup'),
          style: ElevatedButton.styleFrom(minimumSize: const Size(0, 38)),
        ),
      ];
    default:
      return const [];
  }
}
