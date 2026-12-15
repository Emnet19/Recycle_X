import '../../../core/network/api_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../collection/models/pickup_model.dart';

class CompanyService {
  CompanyService._();

  static Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map && data['data'] is Map) return (data['data'] as Map).cast<String, dynamic>();
    return (data as Map).cast<String, dynamic>();
  }

  static List<PickupModel> _extractList(dynamic data) {
    final rawList = data is Map && data['data'] is List
        ? data['data'] as List
        : (data is List ? data : const []);
    return rawList.whereType<Map>().map((e) => PickupModel.fromJson(e.cast<String, dynamic>())).toList();
  }

  static Future<Map<String, dynamic>> getProfile() async {
    final data = await ApiClient.get(ApiEndpoints.companyProfile);
    return _asMap(data);
  }

  static Future<Map<String, dynamic>> updateProfile({String? fullName, String? companyName, String? registrationNumber, String? phoneNumber, String? zoneOrSubcity}) async {
    final payload = <String, dynamic>{
      if (fullName != null && fullName.trim().isNotEmpty) 'fullName': fullName.trim(),
      if (companyName != null && companyName.trim().isNotEmpty) 'companyName': companyName.trim(),
      if (registrationNumber != null && registrationNumber.trim().isNotEmpty) 'registrationNumber': registrationNumber.trim(),
      if (phoneNumber != null && phoneNumber.trim().isNotEmpty) 'phoneNumber': phoneNumber.trim(),
      if (zoneOrSubcity != null && zoneOrSubcity.trim().isNotEmpty) 'zoneOrSubcity': zoneOrSubcity.trim(),
    };
    final data = await ApiClient.patch(ApiEndpoints.companyProfile, payload);
    return _asMap(data);
  }

  static Future<List<PickupModel>> collections({String? status}) async {
    final query = status != null ? '?status=$status' : '';
    final data = await ApiClient.get('${ApiEndpoints.companyCollections}$query');
    return _extractList(data);
  }
}
