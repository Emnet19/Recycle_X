import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../components/app_ui.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/api_logger.dart';
import '../../../../core/routing/app_router.dart';
import '../../providers/auth_provider.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _signIn(AuthProvider auth) async {
    if (!_formKey.currentState!.validate()) return;
    final success = await auth.signInWithEmail(
      email: _emailController.text.trim(),
      password: _passwordController.text,
    );
    if (!mounted) return;
    if (success && auth.userRole != null) {
      Navigator.pushNamedAndRemoveUntil(
        context,
        AppRouter.homeRouteForRole(auth.userRole),
        (_) => false,
      );
      return;
    }
    final error = auth.error;
    if (error != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error), backgroundColor: AppColors.error),
      );
      auth.clearError();
    }
  }

  Future<void> _openServerSettings() async {
    final controller = TextEditingController(text: ApiEndpoints.baseUrl);
    String? dialogError;
    bool checking = false;

    await showDialog<void>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Server connection'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Use the Android emulator address or enter your computer LAN address for a physical phone.',
                  style: TextStyle(fontSize: 13, color: AppColors.textSecondary, height: 1.4),
                ),
                const SizedBox(height: 14),
                const FieldLabel('API base URL'),
                TextField(
                  controller: controller,
                  keyboardType: TextInputType.url,
                  decoration: const InputDecoration(hintText: 'http://192.168.x.x:5000/api/v1'),
                ),
                if (dialogError != null) ...[
                  const SizedBox(height: 10),
                  InlineMessage(message: dialogError!, error: true),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: checking
                  ? null
                  : () async {
                      await ApiEndpoints.saveRuntimeOverride(null);
                      if (dialogContext.mounted) Navigator.pop(dialogContext);
                      if (mounted) setState(() {});
                    },
              child: const Text('Reset default'),
            ),
            FilledButton(
              onPressed: checking
                  ? null
                  : () async {
                      setDialogState(() {
                        checking = true;
                        dialogError = null;
                      });
                      try {
                        final raw = controller.text.trim().replaceAll(RegExp(r'/+$'), '');
                        ApiEndpoints.setRuntimeOverride(raw);
                        await ApiClient.get(ApiEndpoints.health, auth: false);
                        await ApiEndpoints.saveRuntimeOverride(raw);
                        ApiLogger.config(ApiEndpoints.baseUrl);
                        if (!context.mounted) return;
                        if (dialogContext.mounted) Navigator.pop(dialogContext);
                        setState(() {});
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Connected to the RecycleX backend.')),
                        );
                      } on ArgumentError {
                        setDialogState(() {
                          checking = false;
                          dialogError = 'Enter a valid http:// or https:// URL.';
                        });
                      } on ApiException catch (error) {
                        setDialogState(() {
                          checking = false;
                          dialogError = error.message;
                        });
                      } catch (_) {
                        setDialogState(() {
                          checking = false;
                          dialogError = 'Unable to connect to the backend.';
                        });
                      }
                    },
              child: checking
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Test & save'),
            ),
          ],
        ),
      ),
    );
    controller.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    return AuthShell(
      eyebrow: 'Welcome back',
      title: 'Sign in to your workspace',
      subtitle: 'Manage collections, pickups, and cleaner neighborhoods from one place.',
      onBack: Navigator.canPop(context) ? () => Navigator.pop(context) : null,
      footer: Column(
        children: [
          const Text(
            'Collectors and companies require administrator approval. Administrators use the separate web portal.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: AppColors.textMuted, height: 1.4),
          ),
          const SizedBox(height: 4),
          TextButton.icon(
            onPressed: _openServerSettings,
            icon: const Icon(Icons.dns_outlined, size: 16),
            label: Text(
              'Server: ${Uri.tryParse(ApiEndpoints.baseUrl)?.authority ?? ApiEndpoints.baseUrl}',
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const FieldLabel(AppStrings.emailLabel),
            TextFormField(
              controller: _emailController,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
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
            const SizedBox(height: 16),
            const FieldLabel(AppStrings.passwordLabel),
            TextFormField(
              controller: _passwordController,
              obscureText: _obscurePassword,
              textInputAction: TextInputAction.done,
              onFieldSubmitted: (_) => auth.loading ? null : _signIn(auth),
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.lock_outline_rounded),
                hintText: 'Enter your password',
                suffixIcon: IconButton(
                  onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                  icon: Icon(_obscurePassword
                      ? Icons.visibility_outlined
                      : Icons.visibility_off_outlined),
                ),
              ),
              validator: (value) => value == null || value.isEmpty ? 'Password is required.' : null,
            ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: () => Navigator.pushNamed(context, Routes.forgotPassword),
                child: const Text(AppStrings.forgotPassword),
              ),
            ),
            const SizedBox(height: 4),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: auth.loading ? null : () => _signIn(auth),
                icon: auth.loading
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.arrow_forward_rounded, size: 18),
                label: const Text(AppStrings.login),
              ),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: auth.loading ? null : () => Navigator.pushNamed(context, Routes.register),
                icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
                label: const Text('Create New Account'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
