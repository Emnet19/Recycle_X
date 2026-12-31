import '../../../core/network/api_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../models/pickup_model.dart';

class CollectionService {
  CollectionService._();

  static List<PickupModel> _extractList(dynamic data) {
    final rawList = data is Map && data['data'] is List
        ? data['data'] as List
        : (data is List ? data : const []);
    return rawList
        .whereType<Map>()
        .map((e) => PickupModel.fromJson(e.cast<String, dynamic>()))
        .toList();
  }

  static PickupModel _extractOne(dynamic data) {
    final map = data is Map && data['data'] is Map
        ? (data['data'] as Map).cast<String, dynamic>()
        : (data as Map).cast<String, dynamic>();
    return PickupModel.fromJson(map);
  }

  static Future<PickupModel> createPickup({
    required String type,
    required List<String> categories,
    required DateTime scheduledDate,
    required String street,
    required String subcity,
    String? kebele,
    double? estimatedWeightKg,
    String? notes,
    double? lat,
    double? lng,
  }) async {
    final payload = <String, dynamic>{
      'type': type,
      'categories': categories,
      'scheduledDate': scheduledDate.toUtc().toIso8601String(),
      'address': {
        'street': street,
        'subcity': subcity,
        if (kebele != null && kebele.trim().isNotEmpty) 'kebele': kebele.trim(),
        if (lat != null && lng != null) 'coordinates': {'lat': lat, 'lng': lng},
      },
      if (estimatedWeightKg != null) 'estimatedWeightKg': estimatedWeightKg,
      if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
    };
    final data = await ApiClient.post(ApiEndpoints.collections, payload);
    return _extractOne(data);
  }

  static Future<List<PickupModel>> myPickups({String? status, int limit = 100}) async {
    final params = <String>['limit=$limit'];
    if (status != null && status.isNotEmpty) params.add('status=$status');
    final data = await ApiClient.get('${ApiEndpoints.myCollections}?${params.join('&')}');
    return _extractList(data);
  }

  static Future<PickupModel> myPickup(String id) async {
    final data = await ApiClient.get(ApiEndpoints.myCollection(id));
    return _extractOne(data);
  }

  static Future<PickupModel> cancelMyPickup(String id, {String? note}) async {
    final data = await ApiClient.patch(ApiEndpoints.cancelMyCollection(id), {
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    });
    return _extractOne(data);
  }

  static Future<List<PickupModel>> assignedPickups({String? status, int limit = 100}) async {
    final params = <String>['limit=$limit'];
    if (status != null && status.isNotEmpty) params.add('status=$status');
    final data = await ApiClient.get('${ApiEndpoints.assignedCollections}?${params.join('&')}');
    return _extractList(data);
  }

  static Future<List<PickupModel>> availablePickups() async {
    final data = await ApiClient.get(ApiEndpoints.availableCollections);
    return _extractList(data);
  }

  static Future<PickupModel> updateAssignedStatus(
    String id, {
    required String status,
    double? actualWeightKg,
    String? note,
  }) async {
    final data =
        await ApiClient.patch(ApiEndpoints.assignedCollectionStatus(id), {
      'status': status,
      if (actualWeightKg != null) 'actualWeightKg': actualWeightKg,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    });
    return _extractOne(data);
  }
}
