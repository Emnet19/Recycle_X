import '../../../core/network/api_client.dart';
import '../../../core/network/api_endpoints.dart';

class NotificationItemModel {
  final String id;
  final String title;
  final String message;
  final String type;
  final bool read;
  final String? relatedResourceId;
  final DateTime? createdAt;

  const NotificationItemModel({
    required this.id,
    required this.title,
    required this.message,
    required this.type,
    required this.read,
    this.relatedResourceId,
    this.createdAt,
  });

  factory NotificationItemModel.fromJson(Map<String, dynamic> json) {
    return NotificationItemModel(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      title: (json['title'] ?? 'Notification').toString(),
      message: (json['message'] ?? '').toString(),
      type: (json['type'] ?? '').toString(),
      read: json['read'] == true,
      relatedResourceId: json['relatedResourceId']?.toString(),
      createdAt: json['createdAt'] != null ? DateTime.tryParse(json['createdAt'].toString()) : null,
    );
  }
}

class NotificationPreferencesModel {
  final bool pickupNotifications;
  final bool promotionalNotifications;

  const NotificationPreferencesModel({
    required this.pickupNotifications,
    required this.promotionalNotifications,
  });

  factory NotificationPreferencesModel.fromJson(Map<String, dynamic> json) {
    return NotificationPreferencesModel(
      pickupNotifications: json['pickupNotifications'] != false,
      promotionalNotifications: json['promotionalNotifications'] == true,
    );
  }
}

class NotificationService {
  NotificationService._();

  static Future<List<NotificationItemModel>> listNotifications({int limit = 30}) async {
    final data = await ApiClient.get('${ApiEndpoints.notifications}?limit=$limit');
    final rawList = data is Map && data['data'] is List
        ? data['data'] as List
        : (data is List ? data : const []);
    return rawList
        .whereType<Map>()
        .map((e) => NotificationItemModel.fromJson(e.cast<String, dynamic>()))
        .toList();
  }

  static Future<int> unreadCount() async {
    final data = await ApiClient.get(ApiEndpoints.notificationUnreadCount);
    if (data is Map) {
      final count = data['count'] ?? (data['data'] is Map ? (data['data'] as Map)['count'] : null);
      if (count is num) return count.toInt();
    }
    return 0;
  }

  static Future<NotificationPreferencesModel> getPreferences() async {
    final data = await ApiClient.get(ApiEndpoints.notificationPreferences);
    final map = data is Map && data['data'] is Map
        ? (data['data'] as Map).cast<String, dynamic>()
        : (data as Map).cast<String, dynamic>();
    return NotificationPreferencesModel.fromJson(map);
  }

  static Future<NotificationPreferencesModel> updatePreferences({
    bool? pickupNotifications,
    bool? promotionalNotifications,
  }) async {
    final payload = <String, dynamic>{
      if (pickupNotifications != null) 'pickupNotifications': pickupNotifications,
      if (promotionalNotifications != null) 'promotionalNotifications': promotionalNotifications,
    };
    final data = await ApiClient.patch(ApiEndpoints.notificationPreferences, payload);
    final map = data is Map && data['data'] is Map
        ? (data['data'] as Map).cast<String, dynamic>()
        : (data as Map).cast<String, dynamic>();
    return NotificationPreferencesModel.fromJson(map);
  }

  static Future<void> markAsRead(String id) async {
    await ApiClient.patch(ApiEndpoints.readNotification(id), {});
  }

  static Future<void> markAllAsRead() async {
    await ApiClient.patch(ApiEndpoints.readAllNotifications, {});
  }
}
