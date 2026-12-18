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
    // Remap legacy four-tab callers to the current three-tab profile index.
    final mappedIndex = currentIndex >= 3 ? 2 : currentIndex;
    return RoleBottomNav(currentIndex: mappedIndex);
  }
}
