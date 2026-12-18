import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';
import '../../providers/auth_provider.dart';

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
  final _companyController = TextEditingController();
  final _registrationController = TextEditingController();

  String _selectedRole = AppStrings.roleCustomer;
  bool _obscurePassword = true;
  bool _obscureConfirm = true;

  @override
  void dispose() {
    for (final controller in [
      _nameController,
      _emailController,
      _phoneController,
      _passwordController,
      _confirmController,
      _zoneController,
      _companyController,
      _registrationController,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  String? _validatePassword(String? value) {
    final password = value ?? '';
    if (password.length < 12) return 'Use at least 12 characters.';
    if (!RegExp(r'[A-Z]').hasMatch(password)) return 'Add an uppercase letter.';
    if (!RegExp(r'[a-z]').hasMatch(password)) return 'Add a lowercase letter.';
    if (!RegExp(r'[0-9]').hasMatch(password)) return 'Add a number.';
    if (!RegExp(r'[^A-Za-z0-9]').hasMatch(password)) return 'Add a special character.';
    return null;
  }

  String _roleLabel(String role) {
    switch (role) {
      case AppStrings.roleKebeleCollector:
        return 'Kebele collector';
      case AppStrings.roleCommunityCollector:
        return 'Community collector';
      case AppStrings.roleCompany:
        return 'Recycling company';
      default:
        return 'Customer';
    }
  }

  Future<void> _register(AuthProvider auth) async {
    if (!_formKey.currentState!.validate()) return;
    if (_passwordController.text != _confirmController.text) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Passwords do not match.'), backgroundColor: AppColors.error),
      );
      return;
    }

    final result = await auth.registerWithEmail(
      email: _emailController.text.trim(),
      password: _passwordController.text,
      role: _selectedRole,
      fullName: _nameController.text.trim(),
      phoneNumber: _phoneController.text.trim(),
      zoneOrSubcity: _zoneController.text.trim().isEmpty ? null : _zoneController.text.trim(),
      companyName: _companyController.text.trim().isEmpty ? null : _companyController.text.trim(),
      registrationNumber:
          _registrationController.text.trim().isEmpty ? null : _registrationController.text.trim(),
    );

    if (!mounted) return;
    if (result.success && result.requiresApproval) {
      await showDialog<void>(
        context: context,
        builder: (context) => AlertDialog(
          icon: const Icon(Icons.mark_email_read_outlined, color: AppColors.primary, size: 34),
          title: const Text('Application submitted'),
          content: const Text(
            'Your account is waiting for administrator approval. You can sign in after it is activated.',
          ),
          actions: [
            ElevatedButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Back to sign in'),
            ),
          ],
        ),
      );
      if (mounted) Navigator.pushNamedAndRemoveUntil(context, Routes.login, (_) => false);
      return;
    }
    if (result.success && result.assignedRole != null) {
      Navigator.pushNamedAndRemoveUntil(
        context,
        AppRouter.homeRouteForRole(result.assignedRole),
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
    final requiresApproval = _selectedRole != AppStrings.roleCustomer;

    return AuthShell(
      eyebrow: 'Join the network',
      title: 'Create your RecycleX account',
      subtitle: 'Choose the workspace that matches how you participate in collection.',
      onBack: () => Navigator.pop(context),
      footer: TextButton(
        onPressed: () => Navigator.pushNamedAndRemoveUntil(context, Routes.login, (_) => false),
        child: const Text('Already have an account? Sign in'),
      ),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const FieldLabel('Account type'),
            DropdownButtonFormField<String>(
              initialValue: _selectedRole,
              decoration: const InputDecoration(prefixIcon: Icon(Icons.badge_outlined)),
              items: AppStrings.flutterSupportedRoles
                  .map((role) => DropdownMenuItem(value: role, child: Text(_roleLabel(role))))
                  .toList(),
              onChanged: (value) {
                if (value != null) setState(() => _selectedRole = value);
              },
            ),
            const SizedBox(height: 16),
            const FieldLabel('Full name'),
            TextFormField(
              controller: _nameController,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(prefixIcon: Icon(Icons.person_outline_rounded)),
              validator: (value) => (value?.trim().length ?? 0) < 2 ? 'Enter your full name.' : null,
            ),
            const SizedBox(height: 16),
            const FieldLabel(AppStrings.emailLabel),
            TextFormField(
              controller: _emailController,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(prefixIcon: Icon(Icons.mail_outline_rounded)),
              validator: (value) {
                final email = value?.trim() ?? '';
                return RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)
                    ? null
                    : 'Enter a valid email address.';
              },
            ),
            const SizedBox(height: 16),
            const FieldLabel('Phone number'),
            TextFormField(
              controller: _phoneController,
              keyboardType: TextInputType.phone,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.phone_outlined),
                hintText: '+251 911 222 333',
              ),
              validator: (value) {
                final phone = value?.replaceAll(RegExp(r'[\s()-]'), '') ?? '';
                return RegExp(r'^\+?[0-9]{9,15}$').hasMatch(phone)
                    ? null
                    : 'Enter a valid phone number.';
              },
            ),
            const SizedBox(height: 16),
            const FieldLabel('Service area / subcity'),
            TextFormField(
              controller: _zoneController,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(prefixIcon: Icon(Icons.location_on_outlined)),
              validator: (value) => (value?.trim().length ?? 0) < 2 ? 'Enter your service area.' : null,
            ),
            if (isCompany) ...[
              const SizedBox(height: 16),
              const FieldLabel('Company name'),
              TextFormField(
                controller: _companyController,
                decoration: const InputDecoration(prefixIcon: Icon(Icons.business_outlined)),
                validator: (value) => (value?.trim().length ?? 0) < 2 ? 'Enter your company name.' : null,
              ),
              const SizedBox(height: 16),
              const FieldLabel('Registration number'),
              TextFormField(
                controller: _registrationController,
                decoration: const InputDecoration(prefixIcon: Icon(Icons.numbers_outlined)),
                validator: (value) => (value?.trim().isEmpty ?? true) ? 'Enter a registration number.' : null,
              ),
            ],
            const SizedBox(height: 16),
            const FieldLabel(AppStrings.passwordLabel),
            TextFormField(
              controller: _passwordController,
              obscureText: _obscurePassword,
              textInputAction: TextInputAction.next,
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.lock_outline_rounded),
                suffixIcon: IconButton(
                  onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                  icon: Icon(_obscurePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                ),
              ),
              validator: _validatePassword,
            ),
            const SizedBox(height: 16),
            const FieldLabel('Confirm password'),
            TextFormField(
              controller: _confirmController,
              obscureText: _obscureConfirm,
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.lock_reset_outlined),
                suffixIcon: IconButton(
                  onPressed: () => setState(() => _obscureConfirm = !_obscureConfirm),
                  icon: Icon(_obscureConfirm ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                ),
              ),
              validator: (value) => value == null || value.isEmpty ? 'Confirm your password.' : null,
            ),
            const SizedBox(height: 14),
            if (requiresApproval)
              const InlineMessage(
                message: 'Collector and company accounts are reviewed before access is granted.',
              ),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: auth.loading ? null : () => _register(auth),
              icon: auth.loading
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.arrow_forward_rounded, size: 18),
              label: const Text('Create account'),
            ),
          ],
        ),
      ),
    );
  }
}
