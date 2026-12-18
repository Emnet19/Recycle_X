import 'package:flutter/material.dart';

import '../../../../components/app_ui.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/routing/app_router.dart';
import '../../services/auth_service.dart';

class ForgotPasswordPage extends StatefulWidget {
  const ForgotPasswordPage({super.key});

  @override
  State<ForgotPasswordPage> createState() => _ForgotPasswordPageState();
}

class _ForgotPasswordPageState extends State<ForgotPasswordPage> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  bool _loading = false;
  String? _error;
  String? _success;

  @override
  void dispose() {
    _emailController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
      _success = null;
    });
    try {
      final message = await AuthService.requestPasswordReset(email: _emailController.text.trim());
      if (mounted) setState(() => _success = message);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthShell(
      eyebrow: 'Account recovery',
      title: 'Reset your password',
      subtitle: 'Enter the email connected to your account and we will send the next steps.',
      onBack: () => Navigator.pop(context),
      footer: OutlinedButton.icon(
        onPressed: () => Navigator.pushNamed(context, Routes.resetPassword),
        icon: const Icon(Icons.key_outlined, size: 18),
        label: const Text('I already have a reset token'),
      ),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const FieldLabel('Account email'),
            TextFormField(
              controller: _emailController,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.mail_outline_rounded),
                hintText: 'you@example.com',
              ),
              validator: (value) {
                final email = value?.trim() ?? '';
                return RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)
                    ? null
                    : 'Enter a valid email address.';
              },
            ),
            if (_error != null) ...[
              const SizedBox(height: 14),
              InlineMessage(message: _error!, error: true),
            ],
            if (_success != null) ...[
              const SizedBox(height: 14),
              InlineMessage(message: _success!),
            ],
            const SizedBox(height: 18),
            ElevatedButton.icon(
              onPressed: _loading ? null : _submit,
              icon: _loading
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.send_outlined, size: 18),
              label: const Text('Send reset instructions'),
            ),
          ],
        ),
      ),
    );
  }
}
