import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../services/company_service.dart';
import '../../../collection/models/pickup_model.dart';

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
    setState(() { _loading = true; _error = null; });
    try {
      final results = await Future.wait([CompanyService.getProfile(), CompanyService.collections()]);
      if (!mounted) return;
      setState(() {
        _profile = results[0] as Map<String, dynamic>;
        _collections = results[1] as List<PickupModel>;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('ApiException(', '').replaceFirst(')', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final name = context.watch<AuthProvider>().appUser?.displayName ?? 'Company';
    final companyName = _profile?['companyName']?.toString() ?? name;
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(backgroundColor: AppColors.surface, elevation: 0, title: const Text('Company', style: TextStyle(color: AppColors.companyRole, fontWeight: FontWeight.bold)),
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh, color: AppColors.companyRole))]),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Welcome, $companyName', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
            const SizedBox(height: 6),
            Text(_profile?['email']?.toString() ?? '', style: const TextStyle(color: AppColors.textSecondary)),
            const SizedBox(height: 14),
            if (_loading) const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator())),
            if (_error != null) _card(Text(_error!, style: const TextStyle(color: Colors.red))),
            if (!_loading && _error == null) ...[
              _card(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Company Profile (Day 2)', style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
                const SizedBox(height: 8),
                _row('Company', _profile?['companyName']?.toString() ?? '-'),
                _row('Contact', _profile?['fullName']?.toString() ?? '-'),
                _row('Phone', _profile?['phoneNumber']?.toString() ?? '-'),
                _row('Registration', _profile?['registrationNumber']?.toString() ?? '-'),
                _row('Zone', _profile?['zoneOrSubcity']?.toString() ?? '-'),
              ])),
              const SizedBox(height: 16),
              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                const Text('Assigned Collection Records', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
                Text('${_collections.length}', style: const TextStyle(color: AppColors.textSecondary)),
              ]),
              const SizedBox(height: 8),
              if (_collections.isEmpty)
                _card(const Text('No collection records linked to this company yet.', style: TextStyle(color: AppColors.textSecondary)))
              else
                ..._collections.map((c) => Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.border)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [Expanded(child: Text(c.categoryLabel.isEmpty ? 'Collection' : c.categoryLabel, style: const TextStyle(fontWeight: FontWeight.w700))), _statusChip(c.status)]),
                    const SizedBox(height: 6),
                    Text(c.addressLabel, style: const TextStyle(fontSize: 13, color: AppColors.textSecondary)),
                    Text('Customer: ${c.customerName ?? '-'}', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                    Text('Collector: ${c.collectorName ?? '-'}', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                    if (c.actualWeightKg != null) Text('Actual weight: ${c.actualWeightKg} kg', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                  ]),
                )),
            ],
            const SizedBox(height: 16),
            ElevatedButton(onPressed: () => Navigator.pushNamed(context, '/profile'), style: ElevatedButton.styleFrom(backgroundColor: AppColors.buttonGreen, foregroundColor: AppColors.buttonText, elevation: 0), child: const Text('Open Profile', style: TextStyle(fontWeight: FontWeight.w700))),
          ],
        ),
      ),
    );
  }

  Widget _card(Widget child) => Container(width: double.infinity, padding: const EdgeInsets.all(16), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: AppColors.border)), child: child);
  Widget _row(String k, String v) => Padding(padding: const EdgeInsets.only(bottom: 4), child: Row(children: [SizedBox(width: 100, child: Text(k, style: const TextStyle(color: AppColors.textSecondary, fontSize: 13))), Expanded(child: Text(v, style: const TextStyle(fontWeight: FontWeight.w600)))]));
  Widget _statusChip(String status) { Color bg = const Color(0xFFE2E8F0); Color fg = const Color(0xFF334155); if (status == 'COMPLETED') { bg = const Color(0xFFDCFCE7); fg = const Color(0xFF166534); } else if (status == 'PENDING') { bg = const Color(0xFFFEF9C3); fg = const Color(0xFF854D0E); } return Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4), decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)), child: Text(status, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg))); }
}
