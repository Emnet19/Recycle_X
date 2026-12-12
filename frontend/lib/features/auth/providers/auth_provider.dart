import 'package:flutter/material.dart';
import '../models/user_model.dart';
import '../services/auth_service.dart';
import '../../../core/constants/app_strings.dart';
import '../../../core/network/api_client.dart';

/// Auth state backed by Day 1 backend.
class AuthProvider extends ChangeNotifier {
  UserModel? _appUser;
  bool _loading = false;
  String? _error;

  UserModel? get appUser => _appUser;
  bool get loading => _loading;
  String? get error => _error;
  bool get isAuthenticated => _appUser != null && ApiClient.accessToken != null;
  String get userRole => _appUser?.role ?? AppStrings.roleCustomer;

  Future<bool> signInWithEmail({
    required String email,
    required String password,
  }) async {
    _setLoading(true);
    try {
      _appUser = await AuthService.login(email: email, password: password);
      _error = null;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString().replaceAll('Exception: ', '').replaceAll('ApiException', '').trim();
      if (_error != null && _error!.contains(':')) {
        _error = _error!.split(':').last.trim();
      }
      return false;
    } finally {
      _setLoading(false);
    }
  }

  Future<({bool success, bool requiresApproval})> registerWithEmail({
    required String email,
    required String password,
    String role = AppStrings.roleCustomer,
    String? displayName,
    String? phoneNumber,
    String? zoneOrSubcity,
    String? companyName,
    String? registrationNumber,
  }) async {
    _setLoading(true);
    try {
      final result = await AuthService.register(
        email: email,
        password: password,
        role: role,
        fullName: (displayName == null || displayName.trim().isEmpty)
            ? email.split('@').first
            : displayName.trim(),
        phoneNumber: (phoneNumber == null || phoneNumber.trim().isEmpty)
            ? '+251900000000'
            : phoneNumber.trim(),
        zoneOrSubcity: zoneOrSubcity,
        companyName: companyName,
        registrationNumber: registrationNumber,
      );
      if (result.requiresApproval) {
        _appUser = null;
        _error = null;
        notifyListeners();
        return (success: true, requiresApproval: true);
      }
      _appUser = result.user;
      _error = null;
      notifyListeners();
      return (success: true, requiresApproval: false);
    } catch (e) {
      _error = e.toString().replaceAll('Exception: ', '').replaceAll('ApiException', '').trim();
      if (_error != null && _error!.contains(':')) {
        _error = _error!.split(':').last.trim();
      }
      return (success: false, requiresApproval: false);
    } finally {
      _setLoading(false);
    }
  }

  Future<void> refreshProfile() async {
    if (!isAuthenticated) return;
    try {
      _appUser = await AuthService.fetchProfile();
      notifyListeners();
    } catch (_) {}
  }

  Future<void> signOut() async {
    _setLoading(true);
    try {
      await AuthService.logout();
      _appUser = null;
      _error = null;
    } catch (e) {
      _error = e.toString().replaceAll('Exception: ', '');
    } finally {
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
