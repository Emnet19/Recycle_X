import 'package:flutter/material.dart';
import '../models/user_model.dart';
import '../services/auth_service.dart';
import '../../../core/constants/app_strings.dart';
import '../../../core/network/api_client.dart';
import '../../../core/storage/session_storage.dart';
import '../../../core/network/api_logger.dart';

/// Authentication state backed by the RecycleX backend and secure session storage.
class AuthProvider extends ChangeNotifier {
  UserModel? _appUser;
  bool _loading = false;
  bool _restored = false;
  String? _error;

  /// Invoked when an active session becomes invalid/expired mid-session so the
  /// navigator can safely clear the authenticated stack back to onboarding.
  static VoidCallback? onSessionInvalidatedNavigation;

  AuthProvider({UserModel? initialUser}) : _appUser = initialUser {
    ApiClient.onTokensRefreshed = (accessToken, refreshToken) async {
      await SessionStorage.saveTokens(
        accessToken: accessToken,
        refreshToken: refreshToken,
      );
    };
    ApiClient.onSessionInvalidated = () async {
      final hadUser = _appUser != null;
      _appUser = null;
      await SessionStorage.clearSession();
      notifyListeners();
      if (hadUser) {
        onSessionInvalidatedNavigation?.call();
      }
    };
  }

  UserModel? get appUser => _appUser;
  bool get loading => _loading;
  bool get restored => _restored;
  String? get error => _error;
  bool get isAuthenticated => _appUser != null && ApiClient.accessToken != null;

  /// Never defaults to CUSTOMER; null means unauthenticated or unresolved.
  String? get userRole => _appUser?.role;

  bool get isSupportedMobileRole {
    final role = _appUser?.role;
    return role != null && AppStrings.flutterSupportedRoles.contains(role);
  }

  Future<bool> restoreSession() async {
    if (_restored && _appUser != null) return true;
    _setLoading(true);
    try {
      final restoredUser = await AuthService.restoreSession();
      if (restoredUser == null) {
        _appUser = null;
        return false;
      }
      if (!AppStrings.flutterSupportedRoles.contains(restoredUser.role)) {
        await AuthService.logout();
        _appUser = null;
        return false;
      }
      _appUser = restoredUser;
      _error = null;
      ApiLogger.authState('Session restored for role ${restoredUser.role}.');
      return true;
    } catch (_) {
      _appUser = null;
      return false;
    } finally {
      _restored = true;
      _setLoading(false);
    }
  }

  Future<bool> signInWithEmail({
    required String email,
    required String password,
  }) async {
    // A fresh sign-in must never inherit a previous account's token or role.
    ApiClient.clearTokens();
    await SessionStorage.clearSession();
    _appUser = null;
    _setLoading(true);
    _error = null;
    try {
      final authenticatedUser = await AuthService.login(
        email: email,
        password: password,
      );

      if (!AppStrings.flutterSupportedRoles.contains(authenticatedUser.role)) {
        await AuthService.logout();
        _appUser = null;
        _error = authenticatedUser.role == AppStrings.roleAdmin
            ? 'Administrator accounts must sign in using the RecycleX Admin Web Portal.'
            : 'Role "${authenticatedUser.role}" is not supported in this mobile app.';
        notifyListeners();
        return false;
      }

      _appUser = authenticatedUser;
      _error = null;
      ApiLogger.authState('Signed in; authenticated role is ${authenticatedUser.role}.');
      notifyListeners();
      return true;
    } on ApiException catch (e) {
      _appUser = null;
      _error = e.message;
      return false;
    } catch (e) {
      _appUser = null;
      _error = 'Unable to connect to the server. Please check your connection and try again.';
      return false;
    } finally {
      _setLoading(false);
    }
  }

  Future<({bool success, bool requiresApproval, String? assignedRole})> registerWithEmail({
    required String email,
    required String password,
    String role = AppStrings.roleCustomer,
    required String fullName,
    required String phoneNumber,
    String? zoneOrSubcity,
    String? companyName,
    String? registrationNumber,
  }) async {
    _setLoading(true);
    _error = null;
    try {
      final result = await AuthService.register(
        email: email,
        password: password,
        role: role,
        fullName: fullName,
        phoneNumber: phoneNumber,
        zoneOrSubcity: zoneOrSubcity,
        companyName: companyName,
        registrationNumber: registrationNumber,
      );

      if (result.requiresApproval) {
        _appUser = null;
        _error = null;
        notifyListeners();
        return (success: true, requiresApproval: true, assignedRole: result.user.role);
      }

      if (!AppStrings.flutterSupportedRoles.contains(result.user.role)) {
        await AuthService.logout();
        _appUser = null;
        _error = 'Role "${result.user.role}" cannot access this mobile app.';
        notifyListeners();
        return (success: false, requiresApproval: false, assignedRole: null);
      }

      _appUser = result.user;
      _error = null;
      ApiLogger.authState('Registration completed for role ${result.user.role}.');
      notifyListeners();
      return (success: true, requiresApproval: false, assignedRole: result.user.role);
    } on ApiException catch (e) {
      _error = e.message;
      return (success: false, requiresApproval: false, assignedRole: null);
    } catch (e) {
      _error = 'Unable to connect to the server. Please check your connection and try again.';
      return (success: false, requiresApproval: false, assignedRole: null);
    } finally {
      _setLoading(false);
    }
  }

  Future<void> refreshProfile() async {
    if (!isAuthenticated) return;
    try {
      final refreshed = await AuthService.fetchProfile();
      _appUser = refreshed;
      ApiLogger.authState('Profile refreshed for role ${refreshed.role}.');
      notifyListeners();
    } catch (_) {}
  }

  Future<void> signOut() async {
    _setLoading(true);
    try {
      await AuthService.logout();
    } finally {
      _appUser = null;
      _error = null;
      ApiLogger.authState('Signed out; local session cleared.');
      _setLoading(false);
    }
  }

  void _setLoading(bool value) {
    _loading = value;
    notifyListeners();
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }
}
