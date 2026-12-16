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

  // Onboarding slides (no Wallet / EcoCoins)
  static const String onboarding1Title = 'Cleaner Neighborhoods';
  static const String onboarding1Subtitle =
      'Sort plastic, paper, metal, organic, and electronic waste cleanly from home or business.';
  static const String onboarding2Title = 'Scheduled Pickups';
  static const String onboarding2Subtitle =
      'Request scheduled or emergency waste pickups with verified local collection teams.';
  static const String onboarding3Title = 'Track Every Collection';
  static const String onboarding3Subtitle =
      'Follow each request from assignment through completion with full status transparency.';

  // Navigation labels
  static const String navHome = 'Home';
  static const String navPickups = 'Pickups';
  static const String navAssignments = 'Assignments';
  static const String navDashboard = 'Dashboard';
  static const String navCollections = 'Collections';
  static const String navProfile = 'Profile';

  // Common
  static const String getStarted = 'Get Started';
  static const String skip = 'Skip';
  static const String submit = 'Submit';
  static const String cancel = 'Cancel';
  static const String save = 'Save';
}
