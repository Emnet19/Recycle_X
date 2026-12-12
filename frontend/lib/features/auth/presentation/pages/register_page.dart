import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';

/// Registration screen (Day 1 backend integrated).
class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmController = TextEditingController();
  final _zoneController = TextEditingController();
  final _companyNameController = TextEditingController();
  final _regNumberController = TextEditingController();
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  String _selectedRole = AppStrings.roleCustomer;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _passwordController.dispose();
    _confirmController.dispose();
    _zoneController.dispose();
    _companyNameController.dispose();
    _regNumberController.dispose();
    super.dispose();
  }

  String? _validatePassword(String? v) {
    final value = v ?? '';
    if (value.length < 12) return 'Min 12 characters';
    if (!RegExp(r'[A-Z]').hasMatch(value)) return 'Need an uppercase letter';
    if (!RegExp(r'[a-z]').hasMatch(value)) return 'Need a lowercase letter';
    if (!RegExp(r'[0-9]').hasMatch(value)) return 'Need a digit';
    if (!RegExp(r'[^A-Za-z0-9]').hasMatch(value)) return 'Need a special character';
    return null;
  }

  Future<void> _register(AuthProvider auth) async {
    if (!_formKey.currentState!.validate()) return;
    if (_passwordController.text != _confirmController.text) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Passwords do not match.')));
      return;
    }

    final res = await auth.registerWithEmail(
      email: _emailController.text.trim(),
      password: _passwordController.text,
      role: _selectedRole,
      displayName: _nameController.text.trim(),
      phoneNumber: _phoneController.text.trim(),
      zoneOrSubcity: _zoneController.text.trim().isEmpty ? null : _zoneController.text.trim(),
      companyName: _companyNameController.text.trim().isEmpty ? null : _companyNameController.text.trim(),
      registrationNumber: _regNumberController.text.trim().isEmpty ? null : _regNumberController.text.trim(),
    );

    if (!mounted) return;
    if (res.success && res.requiresApproval) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Account created. Awaiting administrator approval before login.'),
        backgroundColor: AppColors.primary,
      ));
      Navigator.pushReplacementNamed(context, Routes.login);
      return;
    }
    if (res.success) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Account created successfully.'),
        backgroundColor: AppColors.primary,
      ));
      Navigator.pushReplacementNamed(context, AppRouter.homeRouteForRole(_selectedRole));
      return;
    }
    if (auth.error != null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(auth.error!), backgroundColor: Colors.red.shade700));
      auth.clearError();
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final isCompany = _selectedRole == AppStrings.roleCompany;
    final isCollector = _selectedRole == AppStrings.roleKebeleCollector || _selectedRole == AppStrings.roleCommunityCollector;

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(backgroundColor: Colors.white, elevation: 0, leading: IconButton(icon: const Icon(Icons.arrow_back, color: AppColors.primary), onPressed: () => Navigator.pop(context))),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
          child: Form(
            key: _formKey,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Create Account', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: AppColors.primary, letterSpacing: -0.5)),
              const SizedBox(height: 6),
              const Text('Register with the RecycleX backend', style: TextStyle(fontSize: 14, color: Color(0xFF6B7280))),
              const SizedBox(height: 24),

              _label('Full Name'),
              _field(_nameController, hint: 'Enter your full name', validator: (v) => (v == null || v.trim().length < 2) ? 'Enter your full name' : null),
              const SizedBox(height: 14),
              _label('Email'),
              _field(_emailController, hint: 'Enter your email', keyboard: TextInputType.emailAddress, validator: (v) => (v == null || !v.contains('@')) ? 'Enter a valid email' : null),
              const SizedBox(height: 14),
              _label('Phone Number'),
              _field(_phoneController, hint: '+2519XXXXXXXX', keyboard: TextInputType.phone, validator: (v) {
                final n = (v ?? '').replaceAll(RegExp(r'[\s()-]'), '');
                return RegExp(r'^\+?[0-9]{9,15}$').hasMatch(n) ? null : 'Enter a valid phone number';
              }),
              const SizedBox(height: 14),
              _label('Password'),
              TextFormField(
                controller: _passwordController, obscureText: _obscurePassword, style: const TextStyle(fontSize: 14),
                decoration: _dec('Create a strong password').copyWith(suffixIcon: IconButton(icon: Icon(_obscurePassword ? Icons.lock : Icons.lock_open, color: AppColors.primaryLight, size: 20), onPressed: () => setState(() => _obscurePassword = !_obscurePassword))),
                validator: _validatePassword,
              ),
              const SizedBox(height: 14),
              _label('Confirm Password'),
              TextFormField(
                controller: _confirmController, obscureText: _obscureConfirm, style: const TextStyle(fontSize: 14),
                decoration: _dec('Repeat your password').copyWith(suffixIcon: IconButton(icon: Icon(_obscureConfirm ? Icons.lock : Icons.lock_open, color: AppColors.primaryLight, size: 20), onPressed: () => setState(() => _obscureConfirm = !_obscureConfirm))),
                validator: (v) => v != _passwordController.text ? 'Passwords do not match' : null,
              ),
              const SizedBox(height: 16),
              _label('Account Type'),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                _roleChip(AppStrings.roleCustomer, 'Customer'),
                _roleChip(AppStrings.roleKebeleCollector, 'Kebele Collector'),
                _roleChip(AppStrings.roleCommunityCollector, 'Community Collector'),
                _roleChip(AppStrings.roleCompany, 'Company'),
              ]),
              if (isCollector) ...[
                const SizedBox(height: 14),
                _label('Zone / Subcity'),
                _field(_zoneController, hint: 'e.g. Bole Sub-City'),
              ],
              if (isCompany) ...[
                const SizedBox(height: 14),
                _label('Company Name'),
                _field(_companyNameController, hint: 'Company name'),
                const SizedBox(height: 14),
                _label('Registration Number'),
                _field(_regNumberController, hint: 'Business registration number'),
              ],
              const SizedBox(height: 10),
              const Text('Customer accounts activate immediately. Collector/company accounts require admin approval.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity, height: 50,
                child: ElevatedButton(
                  onPressed: auth.loading ? null : () => _register(auth),
                  style: ElevatedButton.styleFrom(backgroundColor: AppColors.primary, foregroundColor: Colors.white, elevation: 0, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
                  child: auth.loading ? const SizedBox(height: 22, width: 22, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Text('Create Account', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                ),
              ),
              const SizedBox(height: 14),
              Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                const Text('Already have an account? ', style: TextStyle(fontSize: 13, color: Color(0xFF6B7280))),
                GestureDetector(onTap: () => Navigator.pushReplacementNamed(context, Routes.login), child: const Text('Sign In', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.primary))),
              ]),
              const SizedBox(height: 20),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _label(String t) => Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(t, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF1E293B))));
  Widget _field(TextEditingController c, {required String hint, TextInputType? keyboard, String? Function(String?)? validator}) => TextFormField(controller: c, keyboardType: keyboard, style: const TextStyle(fontSize: 14, color: Color(0xFF1E293B)), decoration: _dec(hint), validator: validator);
  InputDecoration _dec(String hint) => InputDecoration(hintText: hint, hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 14), contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14), enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFFE2E8F0))), focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: AppColors.primary, width: 1.5)), errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Colors.red)), focusedErrorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Colors.red, width: 1.5)));
  Widget _roleChip(String role, String label) {
    final selected = _selectedRole == role;
    return ChoiceChip(label: Text(label), selected: selected, selectedColor: AppColors.primary, labelStyle: TextStyle(fontSize: 12, color: selected ? Colors.white : const Color(0xFF1E293B), fontWeight: selected ? FontWeight.bold : FontWeight.normal), onSelected: (_) => setState(() => _selectedRole = role));
  }
}
