import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';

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

  String _countryCode = '+251';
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
    if (value.length < 12) return 'Minimum 12 characters required';
    if (!RegExp(r'[A-Z]').hasMatch(value)) return 'Include an uppercase letter';
    if (!RegExp(r'[a-z]').hasMatch(value)) return 'Include a lowercase letter';
    if (!RegExp(r'[0-9]').hasMatch(value)) return 'Include a digit';
    if (!RegExp(r'[^A-Za-z0-9]').hasMatch(value)) return 'Include a special character';
    return null;
  }

  String _normalizedPhoneInput() {
    final raw = _phoneController.text.trim();
    if (raw.startsWith('+')) return raw;
    return '$_countryCode $raw';
  }

  Future<void> _register(AuthProvider auth) async {
    if (!_formKey.currentState!.validate()) return;
    if (_passwordController.text != _confirmController.text) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Passwords do not match.')),
      );
      return;
    }

    final res = await auth.registerWithEmail(
      email: _emailController.text.trim(),
      password: _passwordController.text,
      role: _selectedRole,
      fullName: _nameController.text.trim(),
      phoneNumber: _normalizedPhoneInput(),
      zoneOrSubcity: _zoneController.text.trim().isEmpty ? null : _zoneController.text.trim(),
      companyName:
          _companyNameController.text.trim().isEmpty ? null : _companyNameController.text.trim(),
      registrationNumber:
          _regNumberController.text.trim().isEmpty ? null : _regNumberController.text.trim(),
    );

    if (!mounted) return;
    if (res.success && res.requiresApproval) {
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Registration Submitted'),
          content: const Text(
            'Your account has been created and is awaiting administrator approval. '
            'You can sign in once an administrator activates your account.',
          ),
          actions: [
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Back to Sign In'),
            ),
          ],
        ),
      );
      if (mounted) {
        Navigator.pushNamedAndRemoveUntil(context, Routes.login, (_) => false);
      }
      return;
    }

    if (res.success && res.assignedRole != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Account created successfully.'),
          backgroundColor: AppColors.primary,
        ),
      );
      Navigator.pushNamedAndRemoveUntil(
        context,
        AppRouter.homeRouteForRole(res.assignedRole),
        (_) => false,
      );
      return;
    }

    if (auth.error != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(auth.error!), backgroundColor: AppColors.error),
      );
      auth.clearError();
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final isCompany = _selectedRole == AppStrings.roleCompany;
    final isCollector = _selectedRole == AppStrings.roleKebeleCollector ||
        _selectedRole == AppStrings.roleCommunityCollector;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Create Account'),
        backgroundColor: AppColors.surface,
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.border),
                ),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Register for RecycleX',
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Select your account type and enter your details.',
                        style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                      ),
                      const SizedBox(height: 18),
                      _label('Account Type'),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          _roleChip(AppStrings.roleCustomer, 'Customer'),
                          _roleChip(AppStrings.roleKebeleCollector, 'Kebele Collector'),
                          _roleChip(AppStrings.roleCommunityCollector, 'Community Collector'),
                          _roleChip(AppStrings.roleCompany, 'Company'),
                        ],
                      ),
                      const SizedBox(height: 16),
                      _label('Full Name'),
                      TextFormField(
                        controller: _nameController,
                        decoration: const InputDecoration(hintText: 'Enter your full name'),
                        validator: (v) =>
                            (v == null || v.trim().length < 2) ? 'Minimum 2 characters' : null,
                      ),
                      const SizedBox(height: 14),
                      _label('Email'),
                      TextFormField(
                        controller: _emailController,
                        keyboardType: TextInputType.emailAddress,
                        decoration: const InputDecoration(hintText: 'you@example.com'),
                        validator: (v) {
                          final email = v?.trim() ?? '';
                          return RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)
                              ? null
                              : 'Enter a valid email address';
                        },
                      ),
                      const SizedBox(height: 14),
                      _label('Phone Number'),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            width: 96,
                            child: DropdownButtonFormField<String>(
                              initialValue: _countryCode,
                              items: const [
                                DropdownMenuItem(value: '+251', child: Text('+251')),
                                DropdownMenuItem(value: '+254', child: Text('+254')),
                                DropdownMenuItem(value: '+1', child: Text('+1')),
                              ],
                              onChanged: (v) {
                                if (v != null) setState(() => _countryCode = v);
                              },
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextFormField(
                              controller: _phoneController,
                              keyboardType: TextInputType.phone,
                              decoration: const InputDecoration(hintText: '911223344'),
                              validator: (_) {
                                final normalized =
                                    _normalizedPhoneInput().replaceAll(RegExp(r'[\s()-]'), '');
                                return RegExp(r'^\+?[0-9]{9,15}$').hasMatch(normalized)
                                    ? null
                                    : 'Enter a valid phone number';
                              },
                            ),
                          ),
                        ],
                      ),
                      if (isCollector) ...[
                        const SizedBox(height: 14),
                        _label('Service Area / Subcity'),
                        TextFormField(
                          controller: _zoneController,
                          decoration: const InputDecoration(hintText: 'e.g. Bole'),
                        ),
                      ],
                      if (isCompany) ...[
                        const SizedBox(height: 14),
                        _label('Company Name'),
                        TextFormField(
                          controller: _companyNameController,
                          decoration: const InputDecoration(hintText: 'Registered business name'),
                        ),
                        const SizedBox(height: 14),
                        _label('Registration Number'),
                        TextFormField(
                          controller: _regNumberController,
                          decoration: const InputDecoration(hintText: 'Business license / TIN'),
                        ),
                      ],
                      const SizedBox(height: 14),
                      _label('Password'),
                      TextFormField(
                        controller: _passwordController,
                        obscureText: _obscurePassword,
                        decoration: InputDecoration(
                          hintText: 'Minimum 12 characters',
                          suffixIcon: IconButton(
                            icon: Icon(
                              _obscurePassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                              color: AppColors.textMuted,
                              size: 20,
                            ),
                            onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                          ),
                        ),
                        validator: _validatePassword,
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Must include 12+ chars, uppercase, lowercase, number, and symbol.',
                        style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                      ),
                      const SizedBox(height: 14),
                      _label('Confirm Password'),
                      TextFormField(
                        controller: _confirmController,
                        obscureText: _obscureConfirm,
                        decoration: InputDecoration(
                          hintText: 'Re-enter password',
                          suffixIcon: IconButton(
                            icon: Icon(
                              _obscureConfirm
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                              color: AppColors.textMuted,
                              size: 20,
                            ),
                            onPressed: () => setState(() => _obscureConfirm = !_obscureConfirm),
                          ),
                        ),
                        validator: (v) =>
                            v != _passwordController.text ? 'Passwords do not match' : null,
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.surfaceDark,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          _selectedRole == AppStrings.roleCustomer
                              ? 'Customer accounts activate immediately upon registration.'
                              : 'Collector and company registrations require administrator verification before sign-in.',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary,
                            height: 1.35,
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          onPressed: auth.loading ? null : () => _register(auth),
                          child: auth.loading
                              ? const SizedBox(
                                  height: 20,
                                  width: 20,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              : const Text(AppStrings.signup),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Text(
                            'Already have an account? ',
                            style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                          ),
                          TextButton(
                            onPressed: () =>
                                Navigator.pushReplacementNamed(context, Routes.login),
                            child: const Text('Sign In'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _label(String text) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text(
          text,
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary,
          ),
        ),
      );

  Widget _roleChip(String role, String label) {
    final selected = _selectedRole == role;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      selectedColor: AppColors.primaryTint,
      side: BorderSide(color: selected ? AppColors.primary : AppColors.border),
      labelStyle: TextStyle(
        fontSize: 12,
        fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
        color: selected ? AppColors.primary : AppColors.textSecondary,
      ),
      onSelected: (_) => setState(() => _selectedRole = role),
    );
  }
}
