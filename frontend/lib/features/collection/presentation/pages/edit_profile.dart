import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../auth/services/auth_service.dart';
import '../../../company/services/company_service.dart';

class EditProfilePage extends StatefulWidget {
  const EditProfilePage({super.key});

  @override
  State<EditProfilePage> createState() => _EditProfilePageState();
}

class _EditProfilePageState extends State<EditProfilePage> {
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _zoneController = TextEditingController();
  final _companyController = TextEditingController();
  final _regNumberController = TextEditingController();
  bool _saving = false;
  bool _loaded = false;

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _zoneController.dispose();
    _companyController.dispose();
    _regNumberController.dispose();
    super.dispose();
  }

  void _loadFromUser(AuthProvider auth) {
    if (_loaded) return;
    final u = auth.appUser;
    _nameController.text = u?.displayName ?? '';
    _phoneController.text = u?.phoneNumber ?? '';
    _zoneController.text = u?.zoneOrSubcity ?? '';
    _companyController.text = u?.companyName ?? '';
    _regNumberController.text = u?.registrationNumber ?? '';
    _loaded = true;
  }

  Future<void> _save(AuthProvider auth) async {
    final name = _nameController.text.trim();
    final phone = _phoneController.text.trim().replaceAll(RegExp(r'[\s()-]'), '');
    if (name.length < 2) {
      _msg('Please enter your full name (min 2 characters).', error: true);
      return;
    }
    if (!RegExp(r'^\+?[0-9]{9,15}$').hasMatch(phone)) {
      _msg('Enter a valid phone number.', error: true);
      return;
    }

    setState(() => _saving = true);
    try {
      final zone = _zoneController.text.trim().isEmpty ? null : _zoneController.text.trim();
      if (auth.userRole == AppStrings.roleCompany) {
        await CompanyService.updateProfile(
          fullName: name,
          phoneNumber: phone,
          zoneOrSubcity: zone,
          companyName:
              _companyController.text.trim().isEmpty ? null : _companyController.text.trim(),
          registrationNumber:
              _regNumberController.text.trim().isEmpty ? null : _regNumberController.text.trim(),
        );
      } else {
        await AuthService.updateProfile(
          fullName: name,
          phoneNumber: phone,
          zoneOrSubcity: zone,
        );
      }
      await auth.refreshProfile();
      if (!mounted) return;
      _msg('Profile updated successfully.');
      Navigator.pop(context, true);
    } catch (e) {
      if (mounted) _msg(friendlyApiError(e), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _msg(String t, {bool error = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(t), backgroundColor: error ? AppColors.error : AppColors.primary),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    _loadFromUser(auth);
    final email = auth.appUser?.email ?? '';
    final isCompany = auth.userRole == AppStrings.roleCompany;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Edit Profile')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextField(
                controller: _nameController,
                decoration: const InputDecoration(labelText: 'Full Name'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                initialValue: email,
                readOnly: true,
                decoration: const InputDecoration(
                  labelText: 'Email (read-only)',
                  filled: true,
                  fillColor: AppColors.surfaceDark,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _phoneController,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Phone Number'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _zoneController,
                decoration: InputDecoration(
                  labelText: isCompany ? 'Operating Zone / Subcity' : 'Service Area / Subcity',
                ),
              ),
              if (isCompany) ...[
                const SizedBox(height: 12),
                TextField(
                  controller: _companyController,
                  decoration: const InputDecoration(labelText: 'Company Name'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _regNumberController,
                  decoration: const InputDecoration(labelText: 'Registration Number'),
                ),
              ],
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _saving ? null : () => _save(auth),
                  child: _saving
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Save Changes'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
