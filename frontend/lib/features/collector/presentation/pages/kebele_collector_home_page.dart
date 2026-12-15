import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/models/pickup_model.dart';
import '../../../collection/services/collection_service.dart';

class KebeleCollectorHomePage extends StatefulWidget {
  const KebeleCollectorHomePage({super.key});

  @override
  State<KebeleCollectorHomePage> createState() => _KebeleCollectorHomePageState();
}

class _KebeleCollectorHomePageState extends State<KebeleCollectorHomePage> {
  bool _loading = true;
  String? _error;
  List<PickupModel> _assigned = [];
  List<PickupModel> _available = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final results = await Future.wait([CollectionService.assignedPickups(), CollectionService.availablePickups()]);
      if (!mounted) return;
      setState(() { _assigned = results[0]; _available = results[1]; });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst(RegExp(r'^ApiException\(\d+\):\s*'), ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _setStatus(PickupModel p, String status) async {
    try {
      await CollectionService.updateAssignedStatus(p.id, status: status);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Pickup updated to $status.'), backgroundColor: AppColors.greenText));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()), backgroundColor: Colors.red));
    }
  }

  @override
  Widget build(BuildContext context) {
    final name = context.watch<AuthProvider>().appUser?.displayName ?? 'Collector';
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(backgroundColor: AppColors.surface, elevation: 0, title: const Text('Kebele Collector', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.bold)),
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh, color: AppColors.greenText))]),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Welcome, $name', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
            const SizedBox(height: 4),
            const Text('Day 2: view assigned pickups and move them through the allowed status flow.', style: TextStyle(color: AppColors.textSecondary)),
            const SizedBox(height: 14),
            if (_loading) const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator())),
            if (_error != null) _card(Text(_error!, style: const TextStyle(color: Colors.red))),
            if (!_loading) ...[
              _section('Assigned to me', _assigned, showActions: true),
              const SizedBox(height: 14),
              _section('Available in my service area', _available, showActions: false),
              const SizedBox(height: 16),
              ElevatedButton(onPressed: () => Navigator.pushNamed(context, '/profile'), style: ElevatedButton.styleFrom(backgroundColor: AppColors.buttonGreen, foregroundColor: AppColors.buttonText, elevation: 0), child: const Text('Open Profile', style: TextStyle(fontWeight: FontWeight.w700))),
            ],
          ],
        ),
      ),
    );
  }

  Widget _section(String title, List<PickupModel> items, {required bool showActions}) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.textPrimary)), Text('${items.length}', style: const TextStyle(color: AppColors.textSecondary))]),
      const SizedBox(height: 8),
      if (items.isEmpty) _card(const Text('None right now.', style: TextStyle(color: AppColors.textSecondary)))
      else ...items.map((p) => _pickupCard(p, showActions: showActions)),
    ]);
  }

  Widget _pickupCard(PickupModel p, {required bool showActions}) {
    final actions = <Widget>[];
    if (showActions) {
      if (p.status == 'ASSIGNED') {
        actions.add(_actionBtn('Accept', () => _setStatus(p, 'ACCEPTED')));
        actions.add(_actionBtn('Reject', () => _setStatus(p, 'REJECTED'), danger: true));
      } else if (p.status == 'ACCEPTED') {
        actions.add(_actionBtn('Start', () => _setStatus(p, 'IN_PROGRESS')));
      } else if (p.status == 'IN_PROGRESS') {
        actions.add(_actionBtn('Complete', () => _setStatus(p, 'COMPLETED')));
      }
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.border)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [Expanded(child: Text(p.categoryLabel.isEmpty ? 'Pickup' : p.categoryLabel, style: const TextStyle(fontWeight: FontWeight.w700))), _statusChip(p.status)]),
        const SizedBox(height: 6),
        Text(p.addressLabel, style: const TextStyle(fontSize: 13, color: AppColors.textSecondary)),
        Text('Customer: ${p.customerName ?? '-'} ${p.customerPhone != null ? '(${p.customerPhone})' : ''}', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        Text('${p.type} • ${_fmtDate(p.scheduledDate)}', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        if (actions.isNotEmpty) ...[const SizedBox(height: 8), Wrap(spacing: 8, runSpacing: 8, children: actions)],
      ]),
    );
  }

  Widget _actionBtn(String label, VoidCallback onTap, {bool danger = false}) => OutlinedButton(onPressed: onTap, style: OutlinedButton.styleFrom(foregroundColor: danger ? Colors.red : AppColors.greenText, side: BorderSide(color: danger ? Colors.red.shade200 : AppColors.greenText)), child: Text(label));

  static String _fmtDate(DateTime? d) { if (d == null) return '-'; final l = d.toLocal(); return '${l.year}-${l.month.toString().padLeft(2,'0')}-${l.day.toString().padLeft(2,'0')} ${l.hour.toString().padLeft(2,'0')}:${l.minute.toString().padLeft(2,'0')}'; }
  Widget _card(Widget child) => Container(width: double.infinity, padding: const EdgeInsets.all(16), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: AppColors.border)), child: child);
  Widget _statusChip(String status) { Color bg = const Color(0xFFE2E8F0); Color fg = const Color(0xFF334155); if (status == 'COMPLETED') { bg = const Color(0xFFDCFCE7); fg = const Color(0xFF166534); } else if (status == 'PENDING') { bg = const Color(0xFFFEF9C3); fg = const Color(0xFF854D0E); } else if (status == 'CANCELLED' || status == 'REJECTED') { bg = const Color(0xFFFEE2E2); fg = const Color(0xFF991B1B); } else if (status == 'IN_PROGRESS' || status == 'ACCEPTED' || status == 'ASSIGNED') { bg = const Color(0xFFDBEAFE); fg = const Color(0xFF1D4ED8); } return Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4), decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)), child: Text(status, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg))); }
}
