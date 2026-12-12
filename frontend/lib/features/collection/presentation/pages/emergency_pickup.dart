import 'package:flutter/material.dart';

class EmergencyPickupPage extends StatelessWidget {
  const EmergencyPickupPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(backgroundColor: Colors.white, elevation: 0, iconTheme: const IconThemeData(color: Color(0xFF1E293B)), title: const Text('Emergency Pickup', style: TextStyle(color: Color(0xFF1E293B), fontWeight: FontWeight.w800))),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: const Color(0xFFFFF7F7), borderRadius: BorderRadius.circular(16), border: Border.all(color: const Color(0xFFFECACA))),
          child: const Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Not connected to Day 1 backend', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF1E293B))),
            SizedBox(height: 8),
            Text('Emergency pickup API is not part of Day 1 backend routes. This screen is disabled until backend integration is added (no mock submissions).', style: TextStyle(color: Color(0xFF475569), height: 1.4)),
          ]),
        ),
      ),
    );
  }
}

