/// Application copy, role identifiers, and navigation labels.
class AppStrings {
  AppStrings._();

  static const String appName = 'RecycleX';
  static const String tagline = 'Waste Collection & Resource Recovery';

  // Backend UserRole enum values
  static const String roleCustomer = 'customer';
  static const String roleKebeleCollector = 'kebele_collector';
  static const String roleCommunityCollector = 'community_collector';
  static const String roleCollector = 'kebele_collector';
  static const String roleCompany = 'company';
  static const String roleAdmin = 'admin';

  static const Set<String> flutterSupportedRoles = {
    roleCustomer,
    roleKebeleCollector,
    roleCommunityCollector,
    roleCompany,
  };

  // Auth
  static const String login = 'Sign In';
  static const String signup = 'Create Account';
  static const String logout = 'Sign Out';
  static const String continueWithGoogle = 'Continue with Google';
  static const String forgotPassword = 'Forgot Password?';
  static const String emailLabel = 'Email';
  static const String passwordLabel = 'Password';

  // Onboarding slides
  static const String onboarding1Title = 'Schedule pickups in seconds';
  static const String onboarding1Subtitle =
      'Sort your household recyclables by category and pick a convenient collection time.';
  static const String onboarding2Title = 'Track your collector live';
  static const String onboarding2Subtitle =
      'Know when your Kebele or Community collector is assigned and on the way to your gate.';
  static const String onboarding3Title = 'Verified recycling impact';
  static const String onboarding3Subtitle =
      'Every completed pickup is weighed, logged, and delivered to verified recycling facilities.';
  static const String getStarted = 'Get started';
  static const String createAccount = 'Create an account';
  static const String signInShort = 'Sign in';

  // Navigation labels
  static const String navHome = 'Home';
  static const String navPickups = 'Pickups';
  static const String navHistory = 'History';
  static const String navAlerts = 'Alerts';
  static const String navAssignments = 'Assignments';
  static const String navDashboard = 'Dashboard';
  static const String navCollections = 'Collections';
  static const String navProfile = 'Profile';

  // Common
  static const String skip = 'Skip';
  static const String next = 'Next';
  static const String submit = 'Submit';
  static const String cancel = 'Cancel';
  static const String save = 'Save';
}
