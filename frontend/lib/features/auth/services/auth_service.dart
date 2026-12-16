import '../../../core/network/api_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/storage/session_storage.dart';
import '../models/user_model.dart';

/// Auth service backed by RecycleX Node.js/Express API.
class AuthService {
  AuthService._();

  static UserModel? _currentUser;

  static UserModel? get currentUser => _currentUser;

  static Future<void> _persistSession(UserModel user) async {
    final access = ApiClient.accessToken;
    final refresh = ApiClient.refreshToken;
    if (access != null && refresh != null) {
      await SessionStorage.saveSession(
        accessToken: access,
        refreshToken: refresh,
        userMap: user.toMap(),
      );
    }
  }

  static Future<UserModel> _applySessionResult(dynamic result) async {
    final map = (result as Map).cast<String, dynamic>();
    final tokens = map['tokens'];
    if (tokens is Map) {
      ApiClient.setTokens(
        accessToken: tokens['accessToken']?.toString(),
        refreshToken: tokens['refreshToken']?.toString(),
      );
    }
    final userRaw = map['user'];
    if (userRaw is! Map) {
      throw const ApiException(statusCode: 500, message: 'Server response missing user payload.');
    }
    _currentUser = UserModel.fromApi(userRaw.cast<String, dynamic>());
    await _persistSession(_currentUser!);
    return _currentUser!;
  }

  static Future<UserModel> login({
    required String email,
    required String password,
  }) async {
    final data = await ApiClient.post(
      ApiEndpoints.login,
      {'email': email.trim(), 'password': password},
      auth: false,
    );
    await _applySessionResult(data);
    // Authoritative check from /auth/me to guarantee role and active status match DB.
    return fetchMe();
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

  static Future<DateTime?> validatePasswordResetToken({required String token}) async {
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

  static Future<({UserModel user, bool requiresApproval})> register({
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
    final data = await ApiClient.post(ApiEndpoints.register, payload, auth: false);
    final map = (data as Map).cast<String, dynamic>();
    final requiresApproval = map['requiresApproval'] == true;
    final userRaw = (map['user'] as Map).cast<String, dynamic>();
    final user = UserModel.fromApi(userRaw);

    if (!requiresApproval) {
      await _applySessionResult(map);
    } else {
      ApiClient.clearTokens();
      _currentUser = null;
      await SessionStorage.clearSession();
    }
    return (user: user, requiresApproval: requiresApproval);
  }

  static Future<UserModel> fetchMe() async {
    final data = await ApiClient.get(ApiEndpoints.me);
    final map = (data as Map).cast<String, dynamic>();
    _currentUser = UserModel.fromApi(map);
    await _persistSession(_currentUser!);
    return _currentUser!;
  }

  static Future<UserModel> fetchProfile() async {
    final data = await ApiClient.get(ApiEndpoints.profile);
    final map = (data as Map).cast<String, dynamic>();
    _currentUser = UserModel.fromApi(map);
    await _persistSession(_currentUser!);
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
    _currentUser = UserModel.fromApi(map);
    await _persistSession(_currentUser!);
    return _currentUser!;
  }

  static Future<UserModel?> restoreSession() async {
    final stored = await SessionStorage.readSession();
    if (stored.accessToken == null ||
        stored.accessToken!.isEmpty ||
        stored.refreshToken == null ||
        stored.refreshToken!.isEmpty) {
      return null;
    }

    ApiClient.setTokens(
      accessToken: stored.accessToken,
      refreshToken: stored.refreshToken,
    );

    try {
      return await fetchMe();
    } catch (_) {
      ApiClient.clearTokens();
      _currentUser = null;
      await SessionStorage.clearSession();
      return null;
    }
  }

  static Future<void> logout() async {
    try {
      final rt = ApiClient.refreshToken;
      if (ApiClient.accessToken != null) {
        await ApiClient.post(ApiEndpoints.logout, {
          if (rt != null) 'refreshToken': rt,
        });
      }
    } catch (_) {
      // Clear local state regardless of server outcome.
    } finally {
      ApiClient.clearTokens();
      _currentUser = null;
      await SessionStorage.clearSession();
    }
  }
}
