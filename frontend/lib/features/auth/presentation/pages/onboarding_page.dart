import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/routing/app_router.dart';

class OnboardingPage extends StatefulWidget {
  const OnboardingPage({super.key});

  @override
  State<OnboardingPage> createState() => _OnboardingPageState();
}

class _OnboardingPageState extends State<OnboardingPage> {
  final PageController _pageController = PageController();
  int _currentPage = 0;

  static const List<_OnboardingSlide> _slides = [
    _OnboardingSlide(
      title: AppStrings.onboarding1Title,
      subtitle: AppStrings.onboarding1Subtitle,
      image: 'assets/Image/onboarding_1.jpg',
      fallbackIcon: Icons.recycling_rounded,
    ),
    _OnboardingSlide(
      title: AppStrings.onboarding2Title,
      subtitle: AppStrings.onboarding2Subtitle,
      image: 'assets/Image/onboarding_2.jpg',
      fallbackIcon: Icons.local_shipping_outlined,
    ),
    _OnboardingSlide(
      title: AppStrings.onboarding3Title,
      subtitle: AppStrings.onboarding3Subtitle,
      image: 'assets/Image/onboarding_3.jpg',
      fallbackIcon: Icons.verified_outlined,
    ),
  ];

  void _openLogin() {
    Navigator.pushNamed(context, Routes.login);
  }

  void _openRegister() {
    Navigator.pushNamed(context, Routes.register);
  }

  void _skipToWelcome() {
    _pageController.animateToPage(
      _slides.length - 1,
      duration: const Duration(milliseconds: 300),
      curve: Curves.easeOutCubic,
    );
  }

  void _nextPage() {
    if (_currentPage < _slides.length - 1) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 280),
        curve: Curves.easeInOut,
      );
    } else {
      _openLogin();
    }
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isFinalSlide = _currentPage == _slides.length - 1;

    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final compact = constraints.maxHeight < 650;
            final bottomPad = compact ? 16.0 : 24.0;

            return Column(
              children: [
                // Top bar: Left progress indicator + Right Skip / Sign in
                Padding(
                  padding: const EdgeInsets.fromLTRB(22, 12, 16, 4),
                  child: SizedBox(
                    height: 36,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: List.generate(
                            _slides.length,
                            (index) {
                              final active = _currentPage == index;
                              return AnimatedContainer(
                                duration: const Duration(milliseconds: 220),
                                margin: const EdgeInsets.only(right: 6),
                                width: active ? 22 : 6,
                                height: 6,
                                decoration: BoxDecoration(
                                  color: active
                                      ? AppColors.primary
                                      : const Color(0xFFCBD5E1),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                              );
                            },
                          ),
                        ),
                        TextButton(
                          onPressed: isFinalSlide ? _openLogin : _skipToWelcome,
                          style: TextButton.styleFrom(
                            foregroundColor: AppColors.textSecondary,
                            minimumSize: Size.zero,
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: Text(
                            isFinalSlide ? AppStrings.signInShort : AppStrings.skip,
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w500,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                // Main PageView content
                Expanded(
                  child: PageView.builder(
                    controller: _pageController,
                    itemCount: _slides.length,
                    onPageChanged: (index) => setState(() => _currentPage = index),
                    itemBuilder: (context, index) => _SlideView(
                      slide: _slides[index],
                      compact: compact,
                    ),
                  ),
                ),

                // Bottom action buttons
                Padding(
                  padding: EdgeInsets.fromLTRB(22, 8, 22, bottomPad),
                  child: isFinalSlide
                      ? Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            SizedBox(
                              width: double.infinity,
                              height: 50,
                              child: ElevatedButton(
                                onPressed: _openLogin,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.primary,
                                  foregroundColor: Colors.white,
                                  elevation: 0,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  textStyle: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                child: const Text(AppStrings.getStarted),
                              ),
                            ),
                            const SizedBox(height: 10),
                            SizedBox(
                              width: double.infinity,
                              height: 50,
                              child: OutlinedButton(
                                onPressed: _openRegister,
                                style: OutlinedButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: AppColors.textPrimary,
                                  side: const BorderSide(color: AppColors.border),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  textStyle: const TextStyle(
                                    fontSize: 14.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                child: const Text(AppStrings.createAccount),
                              ),
                            ),
                          ],
                        )
                      : SizedBox(
                          width: double.infinity,
                          height: 50,
                          child: ElevatedButton(
                            onPressed: _nextPage,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                              elevation: 0,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                              textStyle: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            child: const Text(AppStrings.next),
                          ),
                        ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _OnboardingSlide {
  final String title;
  final String subtitle;
  final String image;
  final IconData fallbackIcon;

  const _OnboardingSlide({
    required this.title,
    required this.subtitle,
    required this.image,
    required this.fallbackIcon,
  });
}

class _SlideView extends StatelessWidget {
  final _OnboardingSlide slide;
  final bool compact;

  const _SlideView({
    required this.slide,
    required this.compact,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final veryCompact = constraints.maxHeight < 420;
        final maxImageHeight =
            (constraints.maxHeight * (veryCompact ? 0.36 : (compact ? 0.42 : 0.48)))
                .clamp(110.0, 290.0);

        return SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: constraints.maxHeight),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                SizedBox(height: veryCompact ? 8 : 16),
                ConstrainedBox(
                  constraints: BoxConstraints(
                    maxHeight: maxImageHeight,
                    maxWidth: 420,
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(18),
                    child: AspectRatio(
                      aspectRatio: 4 / 3,
                      child: Image.asset(
                        slide.image,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => Container(
                          color: AppColors.primaryTint,
                          alignment: Alignment.center,
                          child: Icon(slide.fallbackIcon, size: 56, color: AppColors.primary),
                        ),
                      ),
                    ),
                  ),
                ),
                SizedBox(height: veryCompact ? 14 : (compact ? 18 : 28)),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 320),
                  child: Text(
                    slide.title,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: veryCompact ? 19 : (compact ? 21 : 24),
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary,
                      height: 1.2,
                      letterSpacing: -0.4,
                    ),
                  ),
                ),
                SizedBox(height: veryCompact ? 6 : (compact ? 8 : 12)),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 320),
                  child: Text(
                    slide.subtitle,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: veryCompact ? 13 : (compact ? 13.5 : 14.5),
                      color: AppColors.textSecondary,
                      height: 1.45,
                    ),
                  ),
                ),
                SizedBox(height: veryCompact ? 12 : 20),
              ],
            ),
          ),
        );
      },
    );
  }
}
