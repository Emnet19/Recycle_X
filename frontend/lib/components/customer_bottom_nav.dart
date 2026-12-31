import 'package:flutter/material.dart';
import 'role_bottom_nav.dart';

/// Backwards-compatible wrapper that delegates to [RoleBottomNav].
class CustomerBottomNav extends StatelessWidget {
  final int currentIndex;

  const CustomerBottomNav({
    super.key,
    required this.currentIndex,
  });

  @override
  Widget build(BuildContext context) {
    return RoleBottomNav(currentIndex: currentIndex.clamp(0, 4));
  }
}
