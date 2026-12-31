import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:recycle_x/core/constants/app_strings.dart';
import 'package:recycle_x/core/routing/app_router.dart';
import 'package:recycle_x/features/auth/presentation/pages/onboarding_page.dart';

void main() {
  Widget buildTestWidget({Key? key, Size screenSize = const Size(390, 844)}) {
    return MediaQuery(
      data: MediaQueryData(size: screenSize),
      child: MaterialApp(
        routes: {
          Routes.login: (context) => Scaffold(appBar: AppBar(), body: const Text('Login Screen')),
          Routes.register: (context) =>
              Scaffold(appBar: AppBar(), body: const Text('Register Screen')),
        },
        home: OnboardingPage(key: key),
      ),
    );
  }

  group('OnboardingPage Tests', () {
    testWidgets('Screen 1 renders Skip, progress indicator, heading, description, and Next',
        (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildTestWidget());
      await tester.pumpAndSettle();

      expect(find.text(AppStrings.onboarding1Title), findsOneWidget);
      expect(find.text(AppStrings.onboarding1Subtitle), findsOneWidget);
      expect(find.widgetWithText(ElevatedButton, AppStrings.next), findsOneWidget);
      expect(find.widgetWithText(TextButton, AppStrings.skip), findsOneWidget);

      final skipRect = tester.getRect(find.widgetWithText(TextButton, AppStrings.skip));
      final titleRect = tester.getRect(find.text(AppStrings.onboarding1Title));
      expect(titleRect.top, greaterThan(skipRect.bottom));
    });

    testWidgets('Screen 2 renders live tracking slide with Skip and Next',
        (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildTestWidget());
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(ElevatedButton, AppStrings.next));
      await tester.pumpAndSettle();

      expect(find.text(AppStrings.onboarding2Title), findsOneWidget);
      expect(find.text(AppStrings.onboarding2Subtitle), findsOneWidget);
      expect(find.widgetWithText(ElevatedButton, AppStrings.next), findsOneWidget);
      expect(find.widgetWithText(TextButton, AppStrings.skip), findsOneWidget);
    });

    testWidgets('Skip on Screen 1 jumps directly to Screen 3 welcome options',
        (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildTestWidget());
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(TextButton, AppStrings.skip));
      await tester.pumpAndSettle();

      expect(find.text(AppStrings.onboarding3Title), findsOneWidget);
      expect(find.text(AppStrings.onboarding3Subtitle), findsOneWidget);
      expect(find.widgetWithText(TextButton, AppStrings.signInShort), findsOneWidget);
      expect(find.widgetWithText(ElevatedButton, AppStrings.getStarted), findsOneWidget);
      expect(find.widgetWithText(OutlinedButton, AppStrings.createAccount), findsOneWidget);
    });

    testWidgets('Screen 3 actions navigate to Login and Register screens',
        (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildTestWidget());
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(TextButton, AppStrings.skip));
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(ElevatedButton, AppStrings.getStarted));
      await tester.pumpAndSettle();
      expect(find.text('Login Screen'), findsOneWidget);

      await tester.pageBack();
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(OutlinedButton, AppStrings.createAccount));
      await tester.pumpAndSettle();
      expect(find.text('Register Screen'), findsOneWidget);

      await tester.pageBack();
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(TextButton, AppStrings.signInShort));
      await tester.pumpAndSettle();
      expect(find.text('Login Screen'), findsOneWidget);
    });

    testWidgets('Responsive across smaller and larger Android device sizes without overflow',
        (WidgetTester tester) async {
      final screenSizes = [
        const Size(320, 568),
        const Size(360, 640),
        const Size(390, 844),
        const Size(412, 915),
      ];

      for (int i = 0; i < screenSizes.length; i++) {
        final size = screenSizes[i];
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1.0;

        await tester.pumpWidget(buildTestWidget(key: ValueKey(i), screenSize: size));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);

        await tester.tap(find.widgetWithText(ElevatedButton, AppStrings.next));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);

        await tester.tap(find.widgetWithText(ElevatedButton, AppStrings.next));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(find.text(AppStrings.getStarted), findsOneWidget);
        expect(find.text(AppStrings.createAccount), findsOneWidget);
      }
      tester.view.resetPhysicalSize();
    });
  });
}
