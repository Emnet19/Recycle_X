/// Backend API endpoints.
class ApiEndpoints {
  ApiEndpoints._();

  // Android Emulator reaches the host machine through 10.0.2.2.
  // Override with --dart-define=API_BASE_URL=... for a physical device or another target.
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:5000/api/v1',
  );

  // Auth
  static const String register = '$baseUrl/auth/register';
  static const String login = '$baseUrl/auth/login';
  static const String refreshToken = '$baseUrl/auth/refresh-token';
  static const String logout = '$baseUrl/auth/logout';
  static const String me = '$baseUrl/auth/me';

  // Users
  static const String profile = '$baseUrl/users/profile';

  // Collections (Day 2)
  static const String collections = '$baseUrl/collections';
  static const String myCollections = '$baseUrl/collections/my';
  static String myCollection(String id) => '$baseUrl/collections/my/$id';
  static String cancelMyCollection(String id) => '$baseUrl/collections/my/$id/cancel';
  static const String assignedCollections = '$baseUrl/collections/assigned';
  static const String availableCollections = '$baseUrl/collections/available';
  static String assignedCollection(String id) => '$baseUrl/collections/assigned/$id';
  static String assignedCollectionStatus(String id) =>
      '$baseUrl/collections/assigned/$id/status';

  // Company (Day 2)
  static const String companyProfile = '$baseUrl/company/profile';
  static const String companyCollections = '$baseUrl/company/collections';
  static String companyCollection(String id) => '$baseUrl/company/collections/$id';
}
