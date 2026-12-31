import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/network/api_endpoints.dart';
import 'core/network/api_logger.dart';
import 'core/routing/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/providers/auth_provider.dart';

final GlobalKey<NavigatorState> rootNavigatorKey = GlobalKey<NavigatorState>();

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiEndpoints.initialize();
  ApiLogger.config(ApiEndpoints.baseUrl);
  AuthProvider.onSessionInvalidatedNavigation = () {
    rootNavigatorKey.currentState?.pushNamedAndRemoveUntil(Routes.onboarding, (_) => false);
  };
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
        navigatorKey: rootNavigatorKey,
        title: 'RecycleX',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        initialRoute: Routes.splash,
        onGenerateRoute: AppRouter.generateRoute,
      ),
    );
  }
}
