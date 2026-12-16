import 'package:flutter/material.dart';
import 'role_bottom_nav.dart';

/// Backwards-compatible wrapper that delegates to [RoleBottomNav]
/// so Wallet is removed and every role navigates to its own Home.
class CustomerBottomNav extends StatelessWidget {
  final int currentIndex;

  const CustomerBottomNav({
    super.key,
    required this.currentIndex,
  });

  @override
  Widget build(BuildContext context) {
    // Remap legacy index 3 (Profile) -> index 2 (Profile) now that Wallet is removed.
    final mappedIndex = currentIndex >= 3 ? 2 : currentIndex;
    return RoleBottomNav(currentIndex: mappedIndex);
  }
}
