import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/app_router.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../collection/models/pickup_model.dart';
import '../../services/admin_service.dart';
import 'package:provider/provider.dart';

class AdminDashboardPage extends StatefulWidget {
  const AdminDashboardPage({super.key});

  @override
  State<AdminDashboardPage> createState() => _AdminDashboardPageState();
}

class _AdminDashboardPageState extends State<AdminDashboardPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _users = [];
  List<PickupModel> _pickups = [];
  List<Map<String, dynamic>> _audit = [];
  final _userSearchController = TextEditingController();
  String _userStatusFilter = '';
  String _userRoleFilter = '';

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    _userSearchController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await Future.wait([
        AdminService.users(),
        AdminService.pickups(),
        AdminService.auditLogs(),
      ]);
      if (!mounted) return;
      setState(() {
        _users = result[0] as List<Map<String, dynamic>>;
        _pickups = result[1] as List<PickupModel>;
        _audit = result[2] as List<Map<String, dynamic>>;
      });
    } catch (error) {
      if (mounted) setState(() => _error = _message(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _approve(Map<String, dynamic> user) async {
    await _perform(() => AdminService.approveUser(user['id'].toString()),
        'Account approved.');
  }

  Future<void> _reject(Map<String, dynamic> user) async {
    final reason =
        await _reasonDialog('Reject account', 'Reason for rejection');
    if (reason == null) return;
    await _perform(
        () => AdminService.rejectUser(user['id'].toString(), reason: reason),
        'Account rejected.');
  }

  Future<void> _status(Map<String, dynamic> user, String status) async {
    final reason =
        await _reasonDialog('$status account', 'Reason for status change');
    if (reason == null) return;
    await _perform(
        () => AdminService.updateUserStatus(user['id'].toString(),
            status: status, reason: reason),
        'Account status updated.');
  }

  Future<void> _perform(
      Future<Object> Function() action, String success) async {
    try {
      await action();
      if (!mounted) return;
      _snack(success);
      await _load();
    } catch (error) {
      if (mounted) _snack(_message(error), error: true);
    }
  }

  Future<String?> _reasonDialog(String title, String hint) async {
    final controller = TextEditingController();
    final result = await showDialog<String>(
        context: context,
        builder: (context) => AlertDialog(
                title: Text(title),
                content: TextField(
                    controller: controller,
                    maxLines: 3,
                    decoration: InputDecoration(hintText: hint)),
                actions: [
                  TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text('Cancel')),
                  ElevatedButton(
                      onPressed: () {
                        if (controller.text.trim().length < 5) return;
                        Navigator.pop(context, controller.text.trim());
                      },
                      child: const Text('Confirm'))
                ]));
    controller.dispose();
    return result;
  }

  Future<void> _assign(PickupModel pickup) async {
    final collectors = _users
        .where((user) =>
            ['kebele_collector', 'community_collector']
                .contains(user['role']) &&
            user['status'] == 'ACTIVE')
        .toList();
    if (collectors.isEmpty) {
      _snack('No active collectors are available.', error: true);
      return;
    }
    String selected = collectors.first['id'].toString();
    final chosen = await showDialog<String>(
        context: context,
        builder: (context) => StatefulBuilder(
            builder: (context, setDialogState) => AlertDialog(
                    title: const Text('Assign collector'),
                    content: DropdownButtonFormField<String>(
                        initialValue: selected,
                        items: collectors
                            .map((user) => DropdownMenuItem(
                                value: user['id'].toString(),
                                child: Text(
                                    '${user['fullName'] ?? '-'} (${user['role']})')))
                            .toList(),
                        onChanged: (value) {
                          if (value != null) {
                            setDialogState(() => selected = value);
                          }
                        }),
                    actions: [
                      TextButton(
                          onPressed: () => Navigator.pop(context),
                          child: const Text('Cancel')),
                      ElevatedButton(
                          onPressed: () => Navigator.pop(context, selected),
                          child: const Text('Assign'))
                    ])));
    if (chosen == null) return;
    await _perform(
        () => AdminService.assignPickup(pickup.id, collectorId: chosen),
        'Collector assigned.');
  }

  @override
  Widget build(BuildContext context) {
    final name =
        context.watch<AuthProvider>().appUser?.displayName ?? 'Administrator';
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
          backgroundColor: AppColors.surface,
          elevation: 0,
          title: Text('Admin • $name',
              style: const TextStyle(
                  color: AppColors.greenText, fontWeight: FontWeight.bold)),
          actions: [
            IconButton(
                onPressed: _load,
                icon: const Icon(Icons.refresh, color: AppColors.greenText)),
            IconButton(
                onPressed: () async {
                  await context.read<AuthProvider>().signOut();
                  if (context.mounted) {
                    Navigator.pushNamedAndRemoveUntil(
                        context, Routes.login, (_) => false);
                  }
                },
                icon: const Icon(Icons.logout, color: AppColors.greenText))
          ],
          bottom: TabBar(
              controller: _tabs,
              labelColor: AppColors.primary,
              tabs: const [
                Tab(text: 'Users'),
                Tab(text: 'Pickups'),
                Tab(text: 'Audit')
              ])),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(_error!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.red))))
              : TabBarView(
                  controller: _tabs,
                  children: [_usersTab(), _pickupsTab(), _auditTab()]),
    );
  }

  Widget _usersTab() {
    final filteredUsers = _users.where((user) {
      final search = _userSearchController.text.trim().toLowerCase();
      final matchesSearch = search.isEmpty ||
          [user['fullName'], user['email'], user['phoneNumber'], user['role']]
              .map((value) => value?.toString().toLowerCase() ?? '')
              .any((value) => value.contains(search));
      final matchesStatus =
          _userStatusFilter.isEmpty || user['status'] == _userStatusFilter;
      final matchesRole =
          _userRoleFilter.isEmpty || user['role'] == _userRoleFilter;
      return matchesSearch && matchesStatus && matchesRole;
    }).toList();

    final roles = _users
        .map((user) => user['role']?.toString())
        .whereType<String>()
        .toSet()
        .toList()
      ..sort();

    return RefreshIndicator(
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          TextField(
              controller: _userSearchController,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                  labelText: 'Search users',
                  hintText: 'Name, email, phone, or role',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _userSearchController.text.isEmpty
                      ? null
                      : IconButton(
                          onPressed: () {
                            _userSearchController.clear();
                            setState(() {});
                          },
                          icon: const Icon(Icons.clear)),
                  border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12)))),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(
                child: _userFilterDropdown(
                    label: 'Status',
                    value: _userStatusFilter,
                    items: const [
                      ('', 'All statuses'),
                      ('ACTIVE', 'Active'),
                      ('PENDING_APPROVAL', 'Pending'),
                      ('SUSPENDED', 'Suspended'),
                      ('REJECTED', 'Rejected'),
                      ('DEACTIVATED', 'Deactivated')
                    ],
                    onChanged: (value) =>
                        setState(() => _userStatusFilter = value ?? ''))),
            const SizedBox(width: 10),
            Expanded(
                child: _userFilterDropdown(
                    label: 'Role',
                    value: _userRoleFilter,
                    items: [
                      const ('', 'All roles'),
                      ...roles.map((role) => (role, role.replaceAll('_', ' ')))
                    ],
                    onChanged: (value) =>
                        setState(() => _userRoleFilter = value ?? '')))
          ]),
          const SizedBox(height: 14),
          if (filteredUsers.isEmpty)
            _empty(_users.isEmpty
                ? 'No users found.'
                : 'No users match the selected filters.')
          else
            ...filteredUsers.map(_userCard)
        ]));
  }

  Widget _userFilterDropdown({
    required String label,
    required String value,
    required List<(String, String)> items,
    required ValueChanged<String?> onChanged,
  }) {
    return DropdownButtonFormField<String>(
        initialValue: value,
        isExpanded: true,
        decoration: InputDecoration(
            labelText: label,
            border:
                OutlineInputBorder(borderRadius: BorderRadius.circular(12))),
        items: items
            .map((item) => DropdownMenuItem<String>(
                value: item.$1,
                child: Text(item.$2, overflow: TextOverflow.ellipsis)))
            .toList(),
        onChanged: onChanged);
  }

  Widget _userCard(Map<String, dynamic> user) {
    final status = user['status']?.toString() ?? '-';
    final role = user['role']?.toString() ?? '-';
    return Card(
        margin: const EdgeInsets.only(bottom: 10),
        child: InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: () => _showUserDetails(user),
            child: Padding(
            padding: const EdgeInsets.all(14),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(
                    child: Text(user['fullName']?.toString() ?? '-',
                        style: const TextStyle(fontWeight: FontWeight.w700))),
                _statusChip(status)
              ]),
              const SizedBox(height: 5),
              Text(user['email']?.toString() ?? '-',
                  style: const TextStyle(color: AppColors.textSecondary)),
              Text('$role • ${user['phoneNumber'] ?? '-'}',
                  style: const TextStyle(
                      fontSize: 12, color: AppColors.textSecondary)),
              if (status == 'PENDING_APPROVAL')
                Row(mainAxisAlignment: MainAxisAlignment.end, children: [
                  TextButton(
                      onPressed: () => _approve(user),
                      child: const Text('Approve')),
                  TextButton(
                      onPressed: () => _reject(user),
                      child: const Text('Reject',
                          style: TextStyle(color: Colors.red)))
                ]),
              if (status == 'ACTIVE' && role != 'admin')
                Align(
                    alignment: Alignment.centerRight,
                    child: TextButton(
                        onPressed: () => _status(user, 'SUSPENDED'),
                        child: const Text('Suspend'))),
              if (status == 'SUSPENDED')
                Align(
                    alignment: Alignment.centerRight,
                    child: TextButton(
                        onPressed: () => _status(user, 'ACTIVE'),
                        child: const Text('Reactivate')))
            ]))));
  }

  Future<void> _showUserDetails(Map<String, dynamic> user) async {
    showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(child: CircularProgressIndicator()));

    Map<String, dynamic> details;
    try {
      details = await AdminService.userDetails(user['id'].toString());
    } catch (error) {
      if (mounted) {
        Navigator.pop(context);
        _snack(_message(error), error: true);
      }
      return;
    }
    if (!mounted) return;
    Navigator.pop(context);

    await showDialog<void>(
        context: context,
        builder: (context) => AlertDialog(
              title: Text(details['fullName']?.toString() ?? 'User details'),
              content: SingleChildScrollView(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                    _detail('Email', details['email']),
                    _detail('Phone', details['phoneNumber']),
                    _detail('Role', details['role']),
                    _detail('Status', details['status']),
                    _detail('Zone/Subcity', details['zoneOrSubcity']),
                    _detail('Company', details['companyName']),
                    _detail('Registration number', details['registrationNumber']),
                    _detail('Created', details['createdAt'])
                  ])),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(context),
                    child: const Text('Close'))
              ],
            ));
  }

  Widget _detail(String label, dynamic value) => Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text('$label: ${value?.toString().trim().isNotEmpty == true ? value : '-'}'));

  Widget _pickupsTab() => RefreshIndicator(
      onRefresh: _load,
      child: ListView(padding: const EdgeInsets.all(16), children: [
        if (_pickups.isEmpty)
          _empty('No pickup requests found.')
        else
          ..._pickups.map((pickup) => Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                  title: Text(pickup.categoryLabel.isEmpty
                      ? 'Pickup'
                      : pickup.categoryLabel),
                  subtitle:
                      Text('${pickup.addressLabel}\nStatus: ${pickup.status}'),
                  isThreeLine: true,
                  trailing: ['PENDING', 'ASSIGNED', 'REJECTED']
                          .contains(pickup.status)
                      ? TextButton(
                          onPressed: () => _assign(pickup),
                          child: const Text('Assign'))
                      : null)))
      ]));

  Widget _auditTab() => RefreshIndicator(
      onRefresh: _load,
      child: ListView(padding: const EdgeInsets.all(16), children: [
        if (_audit.isEmpty)
          _empty('No audit events yet.')
        else
          ..._audit.map((log) => Card(
              child: ListTile(
                  leading: Icon(
                      log['success'] == false
                          ? Icons.error_outline
                          : Icons.history,
                      color: log['success'] == false
                          ? Colors.red
                          : AppColors.primary),
                  title: Text(log['action']?.toString() ?? 'Event'),
                  subtitle: Text(
                      '${log['createdAt'] ?? ''}\n${log['metadata'] ?? ''}'),
                  isThreeLine: true)))
      ]));

  Widget _empty(String text) => Padding(
      padding: const EdgeInsets.all(40),
      child: Center(
          child: Text(text,
              style: const TextStyle(color: AppColors.textSecondary))));
  Widget _statusChip(String text) => Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
          color: text == 'ACTIVE'
              ? const Color(0xFFE8F5E9)
              : const Color(0xFFFFF4D6),
          borderRadius: BorderRadius.circular(99)),
      child: Text(text,
          style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: text == 'ACTIVE'
                  ? AppColors.greenText
                  : Colors.orange.shade800)));
  String _message(Object error) => error
      .toString()
      .replaceFirst(RegExp(r'^ApiException\(\d+\):\s*'), '')
      .replaceFirst('Exception: ', '');
  void _snack(String message, {bool error = false}) =>
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(message),
          backgroundColor: error ? Colors.red.shade700 : AppColors.greenText));
}
