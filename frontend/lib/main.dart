import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/network/api_endpoints.dart';
import 'core/routing/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/providers/auth_provider.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiEndpoints.initialize();
  debugPrint(
    '[HTTP] Backend Base URL: ${ApiEndpoints.baseUrl} '
    '(androidEmulator=${ApiEndpoints.isAndroidEmulator})',
  );
  runApp(const RecycleXApp());
}

class RecycleXApp extends StatelessWidget {
  const RecycleXApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
      ],
      child: MaterialApp(
        title: 'RecycleX',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        initialRoute: Routes.splash,
        onGenerateRoute: AppRouter.generateRoute,
      ),
    );
  }
}
