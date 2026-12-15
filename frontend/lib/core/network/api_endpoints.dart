/// Backend API endpoints.
///
/// Defaults to `http://localhost:5000/api/v1`, which works on:
/// - Chrome / Edge / Windows Desktop
/// - Physical Android phone over USB with `adb reverse tcp:5000 tcp:5000`
///
/// Override for Wi-Fi LAN or Android Emulator when needed:
/// - Physical phone over Wi-Fi: `--dart-define=API_BASE_URL=http://<PC_LAN_IP>:5000/api/v1`
/// - Android Emulator: `--dart-define=API_BASE_URL=http://10.0.2.2:5000/api/v1`
class ApiEndpoints {
  ApiEndpoints._();

  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:5000/api/v1',
  );

  // Auth
  static const String register = '$baseUrl/auth/register';
  static const String login = '$baseUrl/auth/login';
  static const String passwordResetRequest =
      '$baseUrl/auth/password-reset/request';
  static const String passwordResetValidate =
      '$baseUrl/auth/password-reset/validate';
  static const String passwordReset = '$baseUrl/auth/password-reset/reset';
  static const String refreshToken = '$baseUrl/auth/refresh-token';
  static const String logout = '$baseUrl/auth/logout';
  static const String me = '$baseUrl/auth/me';

  // Users
  static const String profile = '$baseUrl/users/profile';
  static const String users = '$baseUrl/users';
  static const String pendingUsers = '$baseUrl/users/pending';
  static String user(String id) => '$baseUrl/users/$id';
  static String approveUser(String id) => '$baseUrl/users/$id/approve';
  static String rejectUser(String id) => '$baseUrl/users/$id/reject';
  static String userStatus(String id) => '$baseUrl/users/$id/status';

  // Admin audit and pickup management
  static const String audit = '$baseUrl/audit';
  static const String adminCollections = '$baseUrl/collections';
  static String assignCollection(String id) =>
      '$baseUrl/collections/$id/assign';
  static String adminCollectionStatus(String id) =>
      '$baseUrl/collections/$id/status';

  // Collections (Day 2)
  static const String collections = '$baseUrl/collections';
  static const String myCollections = '$baseUrl/collections/my';
  static String myCollection(String id) => '$baseUrl/collections/my/$id';
  static String cancelMyCollection(String id) =>
      '$baseUrl/collections/my/$id/cancel';
  static const String assignedCollections = '$baseUrl/collections/assigned';
  static const String availableCollections = '$baseUrl/collections/available';
  static String assignedCollection(String id) =>
      '$baseUrl/collections/assigned/$id';
  static String assignedCollectionStatus(String id) =>
      '$baseUrl/collections/assigned/$id/status';

  // Company (Day 2)
  static const String companyProfile = '$baseUrl/company/profile';
  static const String companyCollections = '$baseUrl/company/collections';
  static String companyCollection(String id) =>
      '$baseUrl/company/collections/$id';
}
