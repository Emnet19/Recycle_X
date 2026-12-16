import 'package:flutter/material.dart';
import 'kebele_collector_home_page.dart';

/// Legacy collector entry point kept as a thin wrapper around
/// [KebeleCollectorHomePage] so any remaining references route cleanly without
/// duplicating dashboard logic or showing placeholder earnings.
class CollectorHomePage extends StatelessWidget {
  const CollectorHomePage({super.key});

  @override
  Widget build(BuildContext context) {
    return const KebeleCollectorHomePage();
  }
}
