import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:recycle_x/core/constants/app_strings.dart';
import 'package:recycle_x/core/routing/app_router.dart';
import 'package:recycle_x/features/auth/models/user_model.dart';
import 'package:recycle_x/features/auth/providers/auth_provider.dart';
import 'package:recycle_x/features/collector/presentation/pages/kebele_collector_home_page.dart';

void main() {
  testWidgets('kebele collector home renders dedicated dashboard without wallet',
      (tester) async {
    final provider = AuthProvider(
      initialUser: const UserModel(
        uid: 'col-keb-1',
        email: 'kebele@recyclex.test',
        role: AppStrings.roleKebeleCollector,
        displayName: 'Dawit Kebele',
        zoneOrSubcity: 'Bole',
      ),
    );

    await tester.pumpWidget(
      ChangeNotifierProvider<AuthProvider>.value(
        value: provider,
        child: const MaterialApp(
          onGenerateRoute: AppRouter.generateRoute,
          home: KebeleCollectorHomePage(),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Kebele Collector'), findsOneWidget);
    expect(find.text('Community Collector'), findsNothing);
    expect(find.text('Wallet'), findsNothing);
    expect(find.textContaining('EcoCoin'), findsNothing);
  });
}
