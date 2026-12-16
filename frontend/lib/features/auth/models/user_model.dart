/// Authenticated RecycleX user profile returned by the backend API.
class UserModel {
  final String uid;
  final String email;
  final String role;
  final String? status;
  final String? displayName;
  final String? phoneNumber;
  final String? zoneOrSubcity;
  final String? companyName;
  final String? registrationNumber;
  final bool emailVerified;
  final DateTime? createdAt;

  const UserModel({
    required this.uid,
    required this.email,
    required this.role,
    this.status,
    this.displayName,
    this.phoneNumber,
    this.zoneOrSubcity,
    this.companyName,
    this.registrationNumber,
    this.emailVerified = false,
    this.createdAt,
  });

  String? get zoneOrOrganization => zoneOrSubcity ?? companyName;

  factory UserModel.fromApi(Map<String, dynamic> map) {
    final roleValue = map['role']?.toString().trim() ?? '';
    if (roleValue.isEmpty) {
      throw const FormatException('Authenticated user payload is missing a role.');
    }
    return UserModel(
      uid: (map['id'] ?? map['_id'] ?? map['uid'] ?? '').toString(),
      email: (map['email'] ?? '').toString(),
      role: roleValue,
      status: map['status']?.toString(),
      displayName: (map['fullName'] ?? map['displayName'])?.toString(),
      phoneNumber: map['phoneNumber']?.toString(),
      zoneOrSubcity: map['zoneOrSubcity']?.toString(),
      companyName: map['companyName']?.toString(),
      registrationNumber: map['registrationNumber']?.toString(),
      emailVerified: map['isEmailVerified'] == true || map['emailVerified'] == true,
      createdAt: map['createdAt'] != null ? DateTime.tryParse(map['createdAt'].toString()) : null,
    );
  }

  factory UserModel.fromMap(Map<String, dynamic> map) => UserModel.fromApi(map);

  Map<String, dynamic> toMap() {
    return {
      'id': uid,
      'email': email,
      'role': role,
      if (status != null) 'status': status,
      if (displayName != null) 'fullName': displayName,
      if (phoneNumber != null) 'phoneNumber': phoneNumber,
      if (zoneOrSubcity != null) 'zoneOrSubcity': zoneOrSubcity,
      if (companyName != null) 'companyName': companyName,
      if (registrationNumber != null) 'registrationNumber': registrationNumber,
      'isEmailVerified': emailVerified,
      if (createdAt != null) 'createdAt': createdAt!.toIso8601String(),
    };
  }

  UserModel copyWith({
    String? uid,
    String? email,
    String? role,
    String? status,
    String? displayName,
    String? phoneNumber,
    String? zoneOrSubcity,
    String? companyName,
    String? registrationNumber,
    bool? emailVerified,
    DateTime? createdAt,
  }) {
    return UserModel(
      uid: uid ?? this.uid,
      email: email ?? this.email,
      role: role ?? this.role,
      status: status ?? this.status,
      displayName: displayName ?? this.displayName,
      phoneNumber: phoneNumber ?? this.phoneNumber,
      zoneOrSubcity: zoneOrSubcity ?? this.zoneOrSubcity,
      companyName: companyName ?? this.companyName,
      registrationNumber: registrationNumber ?? this.registrationNumber,
      emailVerified: emailVerified ?? this.emailVerified,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}
