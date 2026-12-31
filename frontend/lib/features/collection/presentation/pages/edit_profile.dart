import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../../../../components/app_ui.dart';
import '../../../../components/role_bottom_nav.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_strings.dart';
import '../../../../core/storage/session_storage.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../auth/services/auth_service.dart';
import '../../../collection/services/collection_service.dart';
import '../../../company/services/company_service.dart';

class EditProfilePage extends StatefulWidget {
  const EditProfilePage({super.key});

  @override
  State<EditProfilePage> createState() => _EditProfilePageState();
}

class _EditProfilePageState extends State<EditProfilePage> {
  static const List<String> _defaultSubcities = [
    'Addis Ketema',
    'Akaky Kaliti',
    'Arada',
    'Bole',
    'Bole Sub-city',
    'Gulele',
    'Kirkos',
    'Kolfe Keranio',
    'Lemi Kura',
    'Lideta',
    'Nifas Silk-Lafto',
    'Yeka',
  ];

  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _addressController = TextEditingController();
  final _companyController = TextEditingController();
  final _regNumberController = TextEditingController();

  final ImagePicker _picker = ImagePicker();

  bool _saving = false;
  bool _loaded = false;
  String? _selectedSubcity;
  List<String> _subcityOptions = List<String>.from(_defaultSubcities);
  String? _localAvatarPath;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _addressController.dispose();
    _companyController.dispose();
    _regNumberController.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_loaded) {
      _loaded = true;
      _initializeForm();
    }
  }

  Future<void> _initializeForm() async {
    final auth = context.read<AuthProvider>();
    final u = auth.appUser;
    if (u == null) return;

    _nameController.text = u.displayName ?? '';
    _emailController.text = u.email;
    _phoneController.text = u.phoneNumber ?? '';
    _companyController.text = u.companyName ?? '';
    _regNumberController.text = u.registrationNumber ?? '';

    final zone = u.zoneOrSubcity?.trim();
    final discoveredSubcities = <String>{
      if (zone != null && zone.isNotEmpty) zone,
      ..._defaultSubcities,
    };

    String? savedAddress;
    String? savedAvatar;
    try {
      final extras = await SessionStorage.readUserExtras(u.uid);
      savedAddress = extras['pickupAddress']?.toString();
      savedAvatar = extras['avatarPath']?.toString();
    } catch (_) {}

    String? pickupDerivedAddress;
    if (u.role == AppStrings.roleCustomer) {
      try {
        final pickups = await CollectionService.myPickups(limit: 20);
        for (final p in pickups) {
          if (p.subcity.trim().isNotEmpty) {
            discoveredSubcities.add(p.subcity.trim());
          }
          if (pickupDerivedAddress == null && p.addressLabel.trim().isNotEmpty) {
            pickupDerivedAddress = p.addressLabel.trim();
          }
        }
      } catch (_) {}
    }

    if (!mounted) return;
    final options = discoveredSubcities.toList()..sort();
    setState(() {
      _subcityOptions = options;
      _selectedSubcity = (zone != null && zone.isNotEmpty)
          ? zone
          : (options.contains('Bole Sub-city') ? 'Bole Sub-city' : options.first);
      _addressController.text =
          (savedAddress != null && savedAddress.isNotEmpty)
              ? savedAddress
              : (pickupDerivedAddress ?? '');
      _localAvatarPath = savedAvatar;
    });
  }

  Future<void> _pickPhoto() async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_library_outlined, color: AppColors.primary),
                title: const Text('Choose from gallery'),
                onTap: () => Navigator.pop(ctx, ImageSource.gallery),
              ),
              ListTile(
                leading: const Icon(Icons.camera_alt_outlined, color: AppColors.primary),
                title: const Text('Take a photo'),
                onTap: () => Navigator.pop(ctx, ImageSource.camera),
              ),
            ],
          ),
        ),
      ),
    );
    if (source == null) return;

    try {
      final picked = await _picker.pickImage(source: source, imageQuality: 85, maxWidth: 900);
      if (picked == null || !mounted) return;

      final uid = context.read<AuthProvider>().appUser?.uid;
      setState(() => _localAvatarPath = picked.path);
      if (uid != null && uid.isNotEmpty) {
        await SessionStorage.saveUserExtras(userId: uid, avatarPath: picked.path);
      }
      if (!mounted) return;
      _msg('Photo selected and saved on this device (server avatar upload is not yet available).');
    } catch (e) {
      if (mounted) _msg('Unable to pick photo: $e', error: true);
    }
  }

  Future<void> _save(AuthProvider auth) async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    final user = auth.appUser;
    if (user == null) return;

    final name = _nameController.text.trim();
    final email = _emailController.text.trim().toLowerCase();
    final phone = _phoneController.text.trim().replaceAll(RegExp(r'[\s()-]'), '');
    final subcity = _selectedSubcity?.trim();
    final pickupAddress = _addressController.text.trim();

    final emailChanged = email != user.email.trim().toLowerCase();

    setState(() => _saving = true);
    try {
      if (auth.userRole == AppStrings.roleCompany) {
        await CompanyService.updateProfile(
          fullName: name,
          phoneNumber: phone,
          zoneOrSubcity: subcity,
          companyName:
              _companyController.text.trim().isEmpty ? null : _companyController.text.trim(),
          registrationNumber:
              _regNumberController.text.trim().isEmpty ? null : _regNumberController.text.trim(),
        );
      } else {
        await AuthService.updateProfile(
          fullName: name,
          phoneNumber: phone,
          zoneOrSubcity: subcity,
        );
      }

      await SessionStorage.saveUserExtras(
        userId: user.uid,
        pickupAddress: pickupAddress,
        avatarPath: _localAvatarPath,
      );

      await auth.refreshProfile();
      if (!mounted) return;
      _msg(
        emailChanged
            ? 'Profile updated. Email address cannot be changed until re-verification is supported.'
            : 'Profile updated successfully.',
      );
      Navigator.pop(context, true);
    } catch (e) {
      if (mounted) _msg(friendlyApiError(e), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _msg(String t, {bool error = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(t), backgroundColor: error ? AppColors.error : AppColors.primary),
    );
  }

  String _initialsFor(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((s) => s.isNotEmpty).toList();
    if (parts.isEmpty) return 'U';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  String _accountTypeLabel(String role) {
    switch (role) {
      case AppStrings.roleCustomer:
        return 'Household Account';
      case AppStrings.roleKebeleCollector:
        return 'Kebele Collector';
      case AppStrings.roleCommunityCollector:
        return 'Community Collector';
      case AppStrings.roleCompany:
        return 'Company Account';
      default:
        return role.replaceAll('_', ' ');
    }
  }

  Widget _buildAvatar(String name) {
    final path = _localAvatarPath;
    if (!kIsWeb && path != null && path.isNotEmpty) {
      final file = File(path);
      if (file.existsSync()) {
        return CircleAvatar(
          radius: 28,
          backgroundColor: AppColors.primaryTint,
          backgroundImage: FileImage(file),
        );
      }
    }
    return CircleAvatar(
      radius: 28,
      backgroundColor: AppColors.primaryTint,
      child: Text(
        _initialsFor(name),
        style: const TextStyle(
          fontSize: 18,
          fontWeight: FontWeight.w800,
          color: AppColors.primary,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.appUser;
    final role = auth.userRole ?? AppStrings.roleCustomer;
    final isCompany = role == AppStrings.roleCompany;
    final displayName = _nameController.text.trim().isNotEmpty
        ? _nameController.text.trim()
        : (user?.displayName ?? 'RecycleX User');
    final subtitleParts = <String>[
      _accountTypeLabel(role),
      if (_selectedSubcity != null && _selectedSubcity!.isNotEmpty) _selectedSubcity!,
    ];
    final navIndex = role == AppStrings.roleCustomer ? 4 : 2;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: AppColors.textPrimary),
          onPressed: () => Navigator.pop(context, false),
        ),
        title: const Text(
          'Edit profile',
          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 28),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Profile Summary Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x060F172A),
                      blurRadius: 10,
                      offset: Offset(0, 3),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    _buildAvatar(displayName),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            displayName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            subtitleParts.join(' • '),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                          ),
                          const SizedBox(height: 10),
                          InkWell(
                            onTap: _pickPhoto,
                            borderRadius: BorderRadius.circular(8),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              decoration: BoxDecoration(
                                color: AppColors.primaryTint,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.camera_alt_outlined,
                                    size: 15,
                                    color: AppColors.primary,
                                  ),
                                  SizedBox(width: 6),
                                  Text(
                                    'Upload photo',
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.primary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),

              const Text(
                'Personal & pickup details',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 12),

              // Form Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const FieldLabel('Full name'),
                    TextFormField(
                      controller: _nameController,
                      onChanged: (_) => setState(() {}),
                      decoration: _inputDecoration('Enter your full name'),
                      validator: (v) {
                        if (v == null || v.trim().length < 2) {
                          return 'Full name must be at least 2 characters.';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 14),

                    const FieldLabel('Email'),
                    TextFormField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      decoration: _inputDecoration('name@example.com'),
                      validator: (v) {
                        final email = v?.trim() ?? '';
                        if (email.isEmpty || !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
                          return 'Enter a valid email address.';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 14),

                    const FieldLabel('Phone'),
                    TextFormField(
                      controller: _phoneController,
                      keyboardType: TextInputType.phone,
                      decoration: _inputDecoration('+251 911 234 567'),
                      validator: (v) {
                        final phone = (v ?? '').trim().replaceAll(RegExp(r'[\s()-]'), '');
                        if (!RegExp(r'^\+?[0-9]{9,15}$').hasMatch(phone)) {
                          return 'Enter a valid phone number (9 to 15 digits).';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 14),

                    const FieldLabel('Sub-city'),
                    DropdownButtonFormField<String>(
                      initialValue: _subcityOptions.contains(_selectedSubcity)
                          ? _selectedSubcity
                          : _subcityOptions.first,
                      decoration: _inputDecoration('Select sub-city'),
                      isExpanded: true,
                      items: _subcityOptions
                          .map((zone) => DropdownMenuItem(value: zone, child: Text(zone)))
                          .toList(),
                      onChanged: (value) {
                        if (value != null) setState(() => _selectedSubcity = value);
                      },
                      validator: (v) => (v == null || v.trim().isEmpty) ? 'Select a sub-city.' : null,
                    ),
                    const SizedBox(height: 14),

                    const FieldLabel('Pickup address'),
                    TextFormField(
                      controller: _addressController,
                      decoration: _inputDecoration('e.g., Bole Woreda 03, House 412'),
                      validator: (v) {
                        if (v != null && v.trim().isNotEmpty && v.trim().length < 3) {
                          return 'Pickup address is too short.';
                        }
                        return null;
                      },
                    ),

                    if (isCompany) ...[
                      const SizedBox(height: 14),
                      const FieldLabel('Company name'),
                      TextFormField(
                        controller: _companyController,
                        decoration: _inputDecoration('Company name'),
                      ),
                      const SizedBox(height: 14),
                      const FieldLabel('Registration number'),
                      TextFormField(
                        controller: _regNumberController,
                        decoration: _inputDecoration('Registration number'),
                      ),
                    ],

                    const SizedBox(height: 20),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: _saving ? null : () => Navigator.pop(context, false),
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(0, 46),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                            child: const Text('Cancel'),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: ElevatedButton(
                            onPressed: _saving ? null : () => _save(auth),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                              minimumSize: const Size(0, 46),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                            child: _saving
                                ? const SizedBox(
                                    width: 18,
                                    height: 18,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: Colors.white,
                                    ),
                                  )
                                : const Text('Save changes'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: RoleBottomNav(currentIndex: navIndex),
    );
  }

  InputDecoration _inputDecoration(String hint) {
    return InputDecoration(
      hintText: hint,
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.primary, width: 1.5),
      ),
    );
  }
}
