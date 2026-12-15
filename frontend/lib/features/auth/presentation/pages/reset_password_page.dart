import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/app_router.dart';
import '../../services/auth_service.dart';
import '../../../../core/network/api_client.dart';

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
    if (password.length < 12) {
      return 'Use at least 12 characters.';
    }
    if (!RegExp(r'[A-Z]').hasMatch(password)) {
      return 'Add an uppercase letter.';
    }
    if (!RegExp(r'[a-z]').hasMatch(password)) {
      return 'Add a lowercase letter.';
    }
    if (!RegExp(r'[0-9]').hasMatch(password)) {
      return 'Add a digit.';
    }
    if (!RegExp(r'[^A-Za-z0-9]').hasMatch(password)) {
      return 'Add a special character.';
    }
    return null;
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
      final expiresAt =
          await AuthService.validatePasswordResetToken(token: token);
      if (!mounted) return;
      setState(() {
        _tokenChecked = true;
        _tokenValid = true;
        _error = null;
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
      if (!mounted) return;
      setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_completed) return _successView();

    return Scaffold(
      backgroundColor: const Color(0xFFF7FAF8),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.primary, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: _card(),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _card() {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: const Color(0xFFEBF2ED)),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withValues(alpha: 0.05),
              blurRadius: 24,
              offset: const Offset(0, 8))
        ],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Center(
            child: Icon(Icons.lock_reset_rounded,
                size: 52, color: AppColors.primary)),
        const SizedBox(height: 14),
        const Center(
            child: Text('Create a new password',
                style: TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary))),
        const SizedBox(height: 8),
        const Center(
            child: Text(
                'Use the reset link sent to your email. In development, copy the token from the backend terminal.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.textSecondary, height: 1.4))),
        const SizedBox(height: 22),
        _label('Reset Token'),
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
          decoration: _dec('Paste the token or the full reset link'),
          validator: (value) => (value == null || value.trim().length < 32)
              ? 'Reset token is required.'
              : null,
        ),
        const SizedBox(height: 8),
        SizedBox(
          width: double.infinity,
          height: 44,
          child: OutlinedButton(
            onPressed: _checkingToken ? null : _validateToken,
            child: _checkingToken
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('Verify reset token'),
          ),
        ),
        const SizedBox(height: 18),
        _label('New Password'),
        TextFormField(
          controller: _passwordController,
          obscureText: _obscurePassword,
          decoration: _dec('Enter a strong password').copyWith(
              suffixIcon: _visibilityButton(_obscurePassword,
                  () => setState(() => _obscurePassword = !_obscurePassword))),
          validator: _validatePassword,
        ),
        const SizedBox(height: 14),
        _label('Confirm Password'),
        TextFormField(
          controller: _confirmController,
          obscureText: _obscureConfirm,
          decoration: _dec('Repeat your new password').copyWith(
              suffixIcon: _visibilityButton(_obscureConfirm,
                  () => setState(() => _obscureConfirm = !_obscureConfirm))),
          validator: (value) => value != _passwordController.text
              ? 'Passwords do not match.'
              : null,
        ),
        const SizedBox(height: 12),
        const Text(
            'Password requirements: 12+ characters, uppercase, lowercase, digit, and special character.',
            style: TextStyle(
                fontSize: 12, color: AppColors.textSecondary, height: 1.35)),
        if (_error != null) ...[
          const SizedBox(height: 14),
          _message(_error!, error: true),
        ],
        if (_success != null) ...[
          const SizedBox(height: 14),
          _message(_success!),
        ],
        const SizedBox(height: 18),
        SizedBox(
          width: double.infinity,
          height: 50,
          child: ElevatedButton(
            onPressed:
                _submitting || !_tokenChecked || !_tokenValid ? null : _submit,
            style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12))),
            child: _submitting
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                        strokeWidth: 2, color: Colors.white))
                : const Text('Reset Password',
                    style: TextStyle(fontWeight: FontWeight.w700)),
          ),
        ),
      ]),
    );
  }

  Widget _successView() {
    return Scaffold(
      backgroundColor: const Color(0xFFF7FAF8),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: _cardShell(Column(children: [
              const Icon(Icons.check_circle_rounded,
                  color: AppColors.primary, size: 72),
              const SizedBox(height: 18),
              const Text('Password reset complete',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary)),
              const SizedBox(height: 10),
              Text(_success ?? 'You can now log in with your new password.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                      color: AppColors.textSecondary, height: 1.4)),
              const SizedBox(height: 24),
              SizedBox(
                  width: double.infinity,
                  height: 50,
                  child: ElevatedButton(
                      onPressed: () => Navigator.pushNamedAndRemoveUntil(
                          context, Routes.login, (_) => false),
                      style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white),
                      child: const Text('Back to Login'))),
            ])),
          ),
        ),
      ),
    );
  }

  Widget _cardShell(Widget child) => Container(
      padding: const EdgeInsets.all(28),
      decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: const Color(0xFFEBF2ED)),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 24,
                offset: const Offset(0, 8))
          ]),
      child: child);
  Widget _label(String text) => Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(text,
          style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary)));
  InputDecoration _dec(String hint) => InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 14),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
      enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: Color(0xFFE2E8F0))),
      focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.primary, width: 1.5)));
  Widget _visibilityButton(bool obscured, VoidCallback onPressed) => IconButton(
      icon: Icon(
          obscured ? Icons.visibility_outlined : Icons.visibility_off_outlined,
          color: AppColors.primary),
      onPressed: onPressed);
  Widget _message(String text, {bool error = false}) => Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
          color: error ? const Color(0xFFFFF1F2) : const Color(0xFFEAF7EE),
          borderRadius: BorderRadius.circular(10)),
      child: Text(text,
          style: TextStyle(
              color: error ? Colors.red.shade700 : AppColors.greenText,
              height: 1.35)));
  String _formatDate(DateTime date) =>
      '${date.toLocal().year}-${date.toLocal().month.toString().padLeft(2, '0')}-${date.toLocal().day.toString().padLeft(2, '0')}';

  String _normalizedToken() {
    final raw = _tokenController.text.trim();
    final uri = Uri.tryParse(raw);
    final token = uri?.queryParameters['token'];
    return token == null || token.isEmpty ? raw : token;
  }
}
