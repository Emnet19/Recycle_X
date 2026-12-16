class PickupStatusHistoryEntry {
  final String status;
  final DateTime? changedAt;
  final String? note;

  const PickupStatusHistoryEntry({
    required this.status,
    this.changedAt,
    this.note,
  });

  factory PickupStatusHistoryEntry.fromJson(Map<String, dynamic> json) {
    return PickupStatusHistoryEntry(
      status: (json['status'] ?? '').toString(),
      changedAt: json['changedAt'] != null ? DateTime.tryParse(json['changedAt'].toString()) : null,
      note: json['note']?.toString(),
    );
  }
}

class PickupModel {
  final String id;
  final String type;
  final String status;
  final List<String> categories;
  final double? estimatedWeightKg;
  final double? actualWeightKg;
  final DateTime? scheduledDate;
  final String street;
  final String subcity;
  final String? kebele;
  final String? notes;
  final String? customerName;
  final String? customerPhone;
  final String? collectorName;
  final String? collectorPhone;
  final String? collectorZone;
  final String? companyName;
  final List<PickupStatusHistoryEntry> statusHistory;
  final DateTime? completedAt;
  final DateTime? createdAt;

  const PickupModel({
    required this.id,
    required this.type,
    required this.status,
    required this.categories,
    required this.street,
    required this.subcity,
    this.estimatedWeightKg,
    this.actualWeightKg,
    this.scheduledDate,
    this.kebele,
    this.notes,
    this.customerName,
    this.customerPhone,
    this.collectorName,
    this.collectorPhone,
    this.collectorZone,
    this.companyName,
    this.statusHistory = const [],
    this.completedAt,
    this.createdAt,
  });

  factory PickupModel.fromJson(Map<String, dynamic> json) {
    final address = (json['address'] as Map?)?.cast<String, dynamic>() ?? const {};
    final customer =
        json['customerId'] is Map ? (json['customerId'] as Map).cast<String, dynamic>() : null;
    final collector = json['assignedCollectorId'] is Map
        ? (json['assignedCollectorId'] as Map).cast<String, dynamic>()
        : null;
    final company =
        json['companyId'] is Map ? (json['companyId'] as Map).cast<String, dynamic>() : null;
    final rawHistory = json['statusHistory'] as List? ?? const [];

    double? toDouble(dynamic v) {
      if (v is num) return v.toDouble();
      return double.tryParse(v?.toString() ?? '');
    }

    DateTime? toDate(dynamic v) {
      if (v == null) return null;
      return DateTime.tryParse(v.toString());
    }

    return PickupModel(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      type: (json['type'] ?? 'SCHEDULED').toString(),
      status: (json['status'] ?? 'PENDING').toString(),
      categories: (json['categories'] as List? ?? const []).map((e) => e.toString()).toList(),
      estimatedWeightKg: toDouble(json['estimatedWeightKg']),
      actualWeightKg: toDouble(json['actualWeightKg']),
      scheduledDate: toDate(json['scheduledDate']),
      street: (address['street'] ?? '').toString(),
      subcity: (address['subcity'] ?? '').toString(),
      kebele: address['kebele']?.toString(),
      notes: json['notes']?.toString(),
      customerName: customer?['fullName']?.toString(),
      customerPhone: customer?['phoneNumber']?.toString(),
      collectorName: collector?['fullName']?.toString(),
      collectorPhone: collector?['phoneNumber']?.toString(),
      collectorZone: collector?['zoneOrSubcity']?.toString(),
      companyName: company?['companyName']?.toString() ?? company?['fullName']?.toString(),
      statusHistory: rawHistory
          .whereType<Map>()
          .map((e) => PickupStatusHistoryEntry.fromJson(e.cast<String, dynamic>()))
          .toList(),
      completedAt: toDate(json['completedAt']),
      createdAt: toDate(json['createdAt']),
    );
  }

  String get addressLabel {
    final parts = [street, subcity, if (kebele != null && kebele!.isNotEmpty) kebele!]
        .where((p) => p.trim().isNotEmpty)
        .toList();
    return parts.join(', ');
  }

  String get categoryLabel =>
      categories.where((c) => c.isNotEmpty).map((c) => c[0].toUpperCase() + c.substring(1)).join(', ');
}
