import 'package:flutter/material.dart';

import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/routing/app_router.dart';
import '../../services/auth_service.dart';

class ResetPasswordPage extends StatefulWidget {
  final String? initialToken;

  const ResetPasswordPage({super.key, this.initialToken});

  @override
  State<ResetPasswordPage> createState() => _ResetPasswordPageState();
}

class _ResetPasswordPageState extends State<ResetPasswordPage> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _tokenController;
  final _passwordController = TextEditingController();
  final _confirmController = TextEditingController();
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  bool _checkingToken = false;
  bool _submitting = false;
  bool _tokenValid = false;
  bool _tokenChecked = false;
  bool _completed = false;
  String? _error;
  String? _success;

  @override
  void initState() {
    super.initState();
    _tokenController = TextEditingController(text: widget.initialToken ?? '');
    if (_tokenController.text.trim().isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _validateToken());
    }
  }

  @override
  void dispose() {
    _tokenController.dispose();
    _passwordController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  String? _validatePassword(String? value) {
    final password = value ?? '';
    if (password.length < 12) return 'Use at least 12 characters.';
    if (!RegExp(r'[A-Z]').hasMatch(password)) return 'Add an uppercase letter.';
    if (!RegExp(r'[a-z]').hasMatch(password)) return 'Add a lowercase letter.';
    if (!RegExp(r'[0-9]').hasMatch(password)) return 'Add a digit.';
    if (!RegExp(r'[^A-Za-z0-9]').hasMatch(password)) return 'Add a special character.';
    return null;
  }

  String _normalizedToken() {
    final raw = _tokenController.text.trim();
    final uri = Uri.tryParse(raw);
    final token = uri?.queryParameters['token'];
    return token == null || token.isEmpty ? raw : token;
  }

  Future<void> _validateToken() async {
    final token = _normalizedToken();
    if (token.length < 32) {
      setState(() {
        _tokenChecked = false;
        _tokenValid = false;
        _error = 'Paste the reset token from the reset link.';
      });
      return;
    }
    setState(() {
      _checkingToken = true;
      _error = null;
      _success = null;
    });
    try {
      final expiresAt = await AuthService.validatePasswordResetToken(token: token);
      if (!mounted) return;
      setState(() {
        _tokenChecked = true;
        _tokenValid = true;
        _success = expiresAt == null
            ? 'Reset token verified.'
            : 'Reset token verified. It expires ${_formatDate(expiresAt)}.';
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _tokenChecked = true;
        _tokenValid = false;
        _error = error.message;
        _success = null;
      });
    } finally {
      if (mounted) setState(() => _checkingToken = false);
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (!_tokenValid) {
      await _validateToken();
      if (!_tokenValid) return;
    }
    setState(() {
      _submitting = true;
      _error = null;
      _success = null;
    });
    try {
      final message = await AuthService.resetPassword(
        token: _normalizedToken(),
        newPassword: _passwordController.text,
      );
      if (!mounted) return;
      setState(() {
        _completed = true;
        _success = message;
      });
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_completed) return _successView();
    return AuthShell(
      eyebrow: 'Account recovery',
      title: 'Create a new password',
      subtitle: 'Verify your reset link, then choose a strong password for your account.',
      onBack: () => Navigator.pop(context),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const FieldLabel('Reset token'),
            TextFormField(
              controller: _tokenController,
              minLines: 1,
              maxLines: 3,
              onChanged: (_) => setState(() {
                _tokenChecked = false;
                _tokenValid = false;
                _error = null;
                _success = null;
              }),
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.key_outlined),
                hintText: 'Paste the token or full reset link',
              ),
              validator: (value) => (value?.trim().length ?? 0) < 32 ? 'Reset token is required.' : null,
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: _checkingToken ? null : _validateToken,
              icon: _checkingToken
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.verified_outlined, size: 18),
              label: const Text('Verify reset token'),
            ),
            const SizedBox(height: 18),
            const FieldLabel('New password'),
            TextFormField(
              controller: _passwordController,
              obscureText: _obscurePassword,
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
              validator: (value) => value != _passwordController.text ? 'Passwords do not match.' : null,
            ),
            const SizedBox(height: 12),
            const Text(
              'Use 12+ characters with uppercase, lowercase, a digit, and a special character.',
              style: TextStyle(fontSize: 12, color: AppColors.textSecondary, height: 1.35),
            ),
            if (_error != null) ...[const SizedBox(height: 14), InlineMessage(message: _error!, error: true)],
            if (_success != null) ...[const SizedBox(height: 14), InlineMessage(message: _success!)],
            const SizedBox(height: 18),
            ElevatedButton.icon(
              onPressed: _submitting || !_tokenChecked || !_tokenValid ? null : _submit,
              icon: _submitting
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.lock_reset_outlined, size: 18),
              label: const Text('Reset password'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _successView() {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: SectionCard(
                child: Column(
                  children: [
                    const Icon(Icons.check_circle_rounded, color: AppColors.primary, size: 64),
                    const SizedBox(height: 16),
                    Text('Password reset complete', style: Theme.of(context).textTheme.titleLarge),
                    const SizedBox(height: 8),
                    Text(
                      _success ?? 'You can now sign in with your new password.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: AppColors.textSecondary, height: 1.4),
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () => Navigator.pushNamedAndRemoveUntil(context, Routes.login, (_) => false),
                        child: const Text('Back to sign in'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  String _formatDate(DateTime date) =>
      '${date.toLocal().year}-${date.toLocal().month.toString().padLeft(2, '0')}-${date.toLocal().day.toString().padLeft(2, '0')}';
}
