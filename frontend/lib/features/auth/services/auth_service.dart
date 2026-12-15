import '../../../core/network/api_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../models/user_model.dart';

/// Auth service backed by RecycleX Day 1 backend.
class AuthService {
  AuthService._();

  static UserModel? _currentUser;

  static UserModel? get currentUser => _currentUser;

  static UserModel _userFromApi(dynamic data) {
    final map = (data as Map).cast<String, dynamic>();
    return UserModel(
      uid: (map['id'] ?? '').toString(),
      email: (map['email'] ?? '').toString(),
      role: (map['role'] ?? 'customer').toString(),
      status: map['status']?.toString(),
      displayName: map['fullName']?.toString(),
      phoneNumber: map['phoneNumber']?.toString(),
      emailVerified: false,
      createdAt: null,
      ecoCoins: 0,
      initialCoinsAwarded: false,
      zoneOrOrganization:
          map['zoneOrSubcity']?.toString() ?? map['companyName']?.toString(),
    );
  }

  static void _setSessionFromResult(dynamic result) {
    final map = (result as Map).cast<String, dynamic>();
    final tokens = map['tokens'];
    if (tokens is Map) {
      ApiClient.setTokens(
        accessToken: tokens['accessToken']?.toString(),
        refreshToken: tokens['refreshToken']?.toString(),
      );
    }
    final user = map['user'];
    if (user != null) {
      _currentUser = _userFromApi(user);
    }
  }

  static Future<UserModel> login({
    required String email,
    required String password,
  }) async {
    final data = await ApiClient.post(
        ApiEndpoints.login,
        {
          'email': email.trim(),
          'password': password,
        },
        auth: false);
    _setSessionFromResult(data);
    return _currentUser!;
  }

  static Future<String> requestPasswordReset({required String email}) async {
    final data = await ApiClient.post(
      ApiEndpoints.passwordResetRequest,
      {'email': email.trim()},
      auth: false,
    );
    final map = (data as Map).cast<String, dynamic>();
    return (map['message'] ??
            'If an account exists for that email, password-reset instructions have been sent.')
        .toString();
  }

  static Future<DateTime?> validatePasswordResetToken(
      {required String token}) async {
    final data = await ApiClient.post(
      ApiEndpoints.passwordResetValidate,
      {'token': token.trim()},
      auth: false,
    );
    final map = (data as Map).cast<String, dynamic>();
    final value = map['expiresAt'];
    return value == null ? null : DateTime.tryParse(value.toString());
  }

  static Future<String> resetPassword({
    required String token,
    required String newPassword,
  }) async {
    final data = await ApiClient.post(
      ApiEndpoints.passwordReset,
      {'token': token.trim(), 'newPassword': newPassword},
      auth: false,
    );
    final map = (data as Map).cast<String, dynamic>();
    return (map['message'] ?? 'Password reset successfully.').toString();
  }

  /// Registers an account.
  /// Returns (user, requiresApproval). If approval is required, no tokens/session are stored.
  static Future<({UserModel user, bool requiresApproval, String? message})>
      register({
    required String email,
    required String password,
    required String role,
    required String fullName,
    required String phoneNumber,
    String? zoneOrSubcity,
    String? companyName,
    String? registrationNumber,
  }) async {
    final payload = <String, dynamic>{
      'email': email.trim(),
      'password': password,
      'role': role,
      'fullName': fullName.trim(),
      'phoneNumber': phoneNumber.trim(),
      if (zoneOrSubcity != null && zoneOrSubcity.trim().isNotEmpty)
        'zoneOrSubcity': zoneOrSubcity.trim(),
      if (companyName != null && companyName.trim().isNotEmpty)
        'companyName': companyName.trim(),
      if (registrationNumber != null && registrationNumber.trim().isNotEmpty)
        'registrationNumber': registrationNumber.trim(),
    };
    final data =
        await ApiClient.post(ApiEndpoints.register, payload, auth: false);
    final map = (data as Map).cast<String, dynamic>();
    final requiresApproval = map['requiresApproval'] == true;
    final user = _userFromApi(map['user']);
    if (!requiresApproval) {
      _setSessionFromResult(map);
    } else {
      ApiClient.clearTokens();
      _currentUser = null;
    }
    return (user: user, requiresApproval: requiresApproval, message: null);
  }

  static Future<UserModel> fetchMe() async {
    final data = await ApiClient.get(ApiEndpoints.me);
    _currentUser = _userFromApi(data);
    return _currentUser!;
  }

  static Future<UserModel> fetchProfile() async {
    final data = await ApiClient.get(ApiEndpoints.profile);
    // profile returns full user; map common fields
    final map = (data as Map).cast<String, dynamic>();
    _currentUser = UserModel(
      uid: (map['id'] ?? map['_id'] ?? _currentUser?.uid ?? '').toString(),
      email: (map['email'] ?? _currentUser?.email ?? '').toString(),
      role: (map['role'] ?? _currentUser?.role ?? 'customer').toString(),
      status: map['status']?.toString() ?? _currentUser?.status,
      displayName: map['fullName']?.toString() ?? _currentUser?.displayName,
      phoneNumber: map['phoneNumber']?.toString() ?? _currentUser?.phoneNumber,
      emailVerified: false,
      createdAt: null,
      ecoCoins: 0,
      initialCoinsAwarded: false,
      zoneOrOrganization:
          map['zoneOrSubcity']?.toString() ?? map['companyName']?.toString(),
    );
    return _currentUser!;
  }

  static Future<UserModel> updateProfile({
    String? fullName,
    String? phoneNumber,
    String? zoneOrSubcity,
  }) async {
    final payload = <String, dynamic>{
      if (fullName != null) 'fullName': fullName.trim(),
      if (phoneNumber != null) 'phoneNumber': phoneNumber.trim(),
      if (zoneOrSubcity != null) 'zoneOrSubcity': zoneOrSubcity.trim(),
    };
    final data = await ApiClient.patch(ApiEndpoints.profile, payload);
    final map = (data as Map).cast<String, dynamic>();
    _currentUser = UserModel(
      uid: (map['id'] ?? map['_id'] ?? _currentUser?.uid ?? '').toString(),
      email: (map['email'] ?? _currentUser?.email ?? '').toString(),
      role: (map['role'] ?? _currentUser?.role ?? 'customer').toString(),
      status: map['status']?.toString() ?? _currentUser?.status,
      displayName: map['fullName']?.toString(),
      phoneNumber: map['phoneNumber']?.toString(),
      emailVerified: false,
      createdAt: null,
      ecoCoins: 0,
      initialCoinsAwarded: false,
      zoneOrOrganization: map['zoneOrSubcity']?.toString(),
    );
    return _currentUser!;
  }

  static Future<void> logout() async {
    try {
      final rt = ApiClient.refreshToken;
      await ApiClient.post(ApiEndpoints.logout, {
        if (rt != null) 'refreshToken': rt,
      });
    } catch (_) {
      // Clear local session even if server call fails.
    } finally {
      ApiClient.clearTokens();
      _currentUser = null;
    }
  }
}
