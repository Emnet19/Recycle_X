import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../auth/services/auth_service.dart';

class EditProfilePage extends StatefulWidget {
  const EditProfilePage({super.key});

  @override
  State<EditProfilePage> createState() => _EditProfilePageState();
}

class _EditProfilePageState extends State<EditProfilePage> {
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _zoneController = TextEditingController();
  bool _saving = false;
  bool _loaded = false;

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _zoneController.dispose();
    super.dispose();
  }

  void _loadFromUser(AuthProvider auth) {
    if (_loaded) return;
    final u = auth.appUser;
    _nameController.text = u?.displayName ?? '';
    _phoneController.text = u?.phoneNumber ?? '';
    _zoneController.text = u?.zoneOrOrganization ?? '';
    _loaded = true;
  }

  Future<void> _save(AuthProvider auth) async {
    final name = _nameController.text.trim();
    final phone = _phoneController.text.trim().replaceAll(RegExp(r'[\s()-]'), '');
    if (name.length < 2) { _msg('Please enter your full name', error: true); return; }
    if (!RegExp(r'^\+?[0-9]{9,15}$').hasMatch(phone)) { _msg('Enter a valid phone number', error: true); return; }
    setState(() => _saving = true);
    try {
      await AuthService.updateProfile(fullName: name, phoneNumber: phone, zoneOrSubcity: _zoneController.text.trim().isEmpty ? null : _zoneController.text.trim());
      await auth.refreshProfile();
      if (!mounted) return;
      _msg('Profile updated successfully');
      Navigator.pop(context, true);
    } catch (e) {
      _msg(e.toString().replaceAll('Exception: ', ''), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _msg(String t, {bool error = false}) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t), backgroundColor: error ? Colors.red : AppColors.greenText));
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    _loadFromUser(auth);
    final email = auth.appUser?.email ?? '';
    final dn = auth.appUser?.displayName ?? '';
    final initial = dn.isNotEmpty ? dn[0].toUpperCase() : 'U';

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Edit Profile', style: TextStyle(color: AppColors.greenText, fontWeight: FontWeight.bold)),
        backgroundColor: AppColors.background,
        foregroundColor: AppColors.greenText,
        elevation: 0,
        leading: IconButton(icon: const Icon(Icons.arrow_back, color: AppColors.greenText), onPressed: () => Navigator.pop(context)),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(children: [
          CircleAvatar(radius: 46, backgroundColor: AppColors.primaryTint, child: Text(initial, style: const TextStyle(fontSize: 34, color: AppColors.greenText, fontWeight: FontWeight.bold))),
          const SizedBox(height: 24),
          _field(_nameController, 'Full Name', Icons.person_outline),
          const SizedBox(height: 14),
          TextFormField(initialValue: email, readOnly: true, decoration: _dec('Email', Icons.email_outlined).copyWith(filled: true, fillColor: Colors.grey[100])),
          const SizedBox(height: 14),
          _field(_phoneController, 'Phone Number', Icons.phone_outlined, keyboard: TextInputType.phone),
          const SizedBox(height: 14),
          _field(_zoneController, 'Zone / Subcity (optional)', Icons.location_on_outlined),
          const SizedBox(height: 24),
          SizedBox(
            width: double.infinity, height: 52,
            child: ElevatedButton(
              onPressed: _saving ? null : () => _save(auth),
              style: ElevatedButton.styleFrom(backgroundColor: AppColors.buttonGreen, foregroundColor: AppColors.buttonText, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)), elevation: 0),
              child: _saving ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.buttonText)) : const Text('Save Changes', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.buttonText)),
            ),
          ),
        ]),
      ),
    );
  }

  Widget _field(TextEditingController c, String label, IconData icon, {TextInputType? keyboard}) => TextFormField(controller: c, keyboardType: keyboard, decoration: _dec(label, icon));
  InputDecoration _dec(String label, IconData icon) => InputDecoration(labelText: label, prefixIcon: Icon(icon, color: AppColors.greenText), border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: Colors.grey[400]!)), focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.greenText, width: 2)));
}

