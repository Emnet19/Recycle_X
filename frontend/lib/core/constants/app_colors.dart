import 'package:flutter/material.dart';

/// RecycleX design tokens — restrained civic-environmental palette.
class AppColors {
  AppColors._();

  // Brand green (#0A8037)
  static const Color primary = Color(0xFF0A8037);
  static const Color primaryDark = Color(0xFF076129);
  static const Color primaryLight = Color(0xFF0A8037);
  static const Color primaryLighter = Color(0xFFA5D6A7);
  static const Color primaryTint = Color(0xFFEBF7EF);

  static const Color greenText = Color(0xFF0A8037);
  static const Color buttonGreen = Color(0xFF0A8037);
  static const Color buttonText = Colors.white;

  // Neutrals
  static const Color background = Color(0xFFF8FAFC);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color surfaceDark = Color(0xFFF1F5F9);
  static const Color cardBg = Color(0xFFFFFFFF);
  static const Color sectionBg = Color(0xFFF8FAFC);
  static const Color border = Color(0xFFE2E8F0);
  static const Color divider = Color(0xFFE2E8F0);

  // Typography
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textSecondary = Color(0xFF475569);
  static const Color textMuted = Color(0xFF64748B);
  static const Color textOnPrimary = Colors.white;
  static const Color textOnButton = Color(0xFF0A8037);

  // Semantic status
  static const Color success = Color(0xFF15803D);
  static const Color warning = Color(0xFFB45309);
  static const Color error = Color(0xFFDC2626);
  static const Color info = Color(0xFF1D4ED8);

  // Role accents
  static const Color customerRole = Color(0xFF0A8037);
  static const Color kebeleCollectorRole = Color(0xFF0F766E);
  static const Color communityCollectorRole = Color(0xFF0369A1);
  static const Color collectorRole = Color(0xFF0A8037);
  static const Color companyRole = Color(0xFF4338CA);
  static const Color adminRole = Color(0xFFB91C1C);
}
