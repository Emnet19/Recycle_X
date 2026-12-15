import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:recycle_x/core/routing/app_router.dart';
import 'package:recycle_x/features/auth/providers/auth_provider.dart';
import 'package:recycle_x/features/collector/presentation/pages/community_collector_home_page.dart';

void main() {
  testWidgets('community collector home renders day 2 screen', (tester) async {
    await tester.pumpWidget(
      ChangeNotifierProvider<AuthProvider>(
        create: (_) => AuthProvider(),
        child: const MaterialApp(
          onGenerateRoute: AppRouter.generateRoute,
          home: CommunityCollectorHomePage(),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Kebele Collector'), findsOneWidget);
    expect(find.textContaining('Assigned to me'), findsOneWidget);
  });
}
