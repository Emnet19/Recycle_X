import '../../../core/network/api_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../collection/models/pickup_model.dart';

class AdminService {
  AdminService._();

  static List<Map<String, dynamic>> _extractMaps(dynamic data) {
    final raw = data is Map && data['data'] is List
        ? data['data'] as List
        : (data is List ? data : const []);
    return raw
        .whereType<Map>()
        .map((item) => item.cast<String, dynamic>())
        .toList();
  }

  static List<PickupModel> _extractPickups(dynamic data) =>
      _extractMaps(data).map(PickupModel.fromJson).toList();

  static Future<List<Map<String, dynamic>>> users(
      {String? search, String? status, String? role}) async {
    final query = <String, String>{
      'page': '1',
      'limit': '100',
      if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
      if (status != null) 'status': status,
      if (role != null) 'role': role,
    };
    final uri = Uri.parse(ApiEndpoints.users).replace(queryParameters: query);
    return _extractMaps(await ApiClient.get(uri.toString()));
  }

  static Future<List<Map<String, dynamic>>> pendingUsers() async {
    final uri = Uri.parse(ApiEndpoints.pendingUsers)
        .replace(queryParameters: {'page': '1', 'limit': '100'});
    return _extractMaps(await ApiClient.get(uri.toString()));
  }

  static Future<Map<String, dynamic>> userDetails(String id) async {
    return _asMap(await ApiClient.get(ApiEndpoints.user(id)));
  }

  static Future<Map<String, dynamic>> approveUser(String id,
      {String? decisionNotes, String? zoneOrSubcity}) async {
    final data = await ApiClient.patch(ApiEndpoints.approveUser(id), {
      if (decisionNotes != null && decisionNotes.trim().isNotEmpty)
        'decisionNotes': decisionNotes.trim(),
      if (zoneOrSubcity != null && zoneOrSubcity.trim().isNotEmpty)
        'zoneOrSubcity': zoneOrSubcity.trim(),
    });
    return _asMap(data);
  }

  static Future<Map<String, dynamic>> rejectUser(String id,
      {required String reason}) async {
    return _asMap(await ApiClient.patch(
        ApiEndpoints.rejectUser(id), {'reason': reason.trim()}));
  }

  static Future<Map<String, dynamic>> updateUserStatus(String id,
      {required String status, required String reason}) async {
    return _asMap(await ApiClient.patch(ApiEndpoints.userStatus(id),
        {'status': status, 'reason': reason.trim()}));
  }

  static Future<List<PickupModel>> pickups({String? status}) async {
    final query = <String, String>{
      'page': '1',
      'limit': '100',
      if (status != null) 'status': status
    };
    final uri = Uri.parse(ApiEndpoints.adminCollections)
        .replace(queryParameters: query);
    return _extractPickups(await ApiClient.get(uri.toString()));
  }

  static Future<PickupModel> assignPickup(String id,
      {required String collectorId, String? companyId, String? note}) async {
    final data = await ApiClient.patch(ApiEndpoints.assignCollection(id), {
      'collectorId': collectorId,
      if (companyId != null && companyId.isNotEmpty) 'companyId': companyId,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    });
    return PickupModel.fromJson(_asMap(data));
  }

  static Future<List<Map<String, dynamic>>> auditLogs() async {
    final data = await ApiClient.get(Uri.parse(ApiEndpoints.audit)
        .replace(queryParameters: {'page': '1', 'limit': '100'}).toString());
    return _extractMaps(data);
  }

  static Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map && data['data'] is Map) {
      return (data['data'] as Map).cast<String, dynamic>();
    }
    return (data as Map).cast<String, dynamic>();
  }
}
