import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../core/constants/app_constants.dart';
import '../../core/errors/app_failure.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_buttons.dart';
import '../../core/widgets/app_cards.dart';
import '../../core/widgets/app_inputs.dart';
import '../../core/widgets/app_states.dart';
import '../../core/widgets/app_toast.dart';
import '../../shared/models/models.dart';
import '../../shared/providers/app_providers.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  Future<void> _showServerConfigSheet(BuildContext context, WidgetRef ref) async {
    final currentUrl = ref.read(apiBaseUrlProvider);
    final urlCtrl = TextEditingController(text: currentUrl);

    final saved = await showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Konfigurasi Server API', style: Theme.of(ctx).textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(
              'Perubahan disimpan permanen sehingga Anda tidak perlu login ulang saat IP Wi-Fi berubah.',
              style: Theme.of(ctx).textTheme.bodyMedium,
            ),
            const SizedBox(height: 14),
            InputField(
              controller: urlCtrl,
              label: 'Base URL API',
              hint: 'http://10.203.180.126:3000/api/v1',
              prefixIcon: LucideIcons.server,
              keyboardType: TextInputType.url,
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: SecondaryButton(
                    label: 'Tes Koneksi',
                    icon: LucideIcons.wifi,
                    onPressed: () async {
                      final testBase = urlCtrl.text.trim().replaceAll(RegExp(r'/+$'), '');
                      try {
                        final dio = Dio(
                          BaseOptions(
                            connectTimeout: const Duration(seconds: 5),
                            receiveTimeout: const Duration(seconds: 5),
                          ),
                        );
                        await dio.get<Map<String, dynamic>>('$testBase/health');
                        if (ctx.mounted) {
                          AppToast.show(
                            ctx,
                            message: 'Koneksi ke server berhasil.',
                            variant: ToastVariant.success,
                          );
                        }
                      } catch (_) {
                        if (ctx.mounted) {
                          AppToast.show(
                            ctx,
                            message: 'Server tidak terjangkau di $testBase',
                            variant: ToastVariant.error,
                          );
                        }
                      }
                    },
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: PrimaryButton(
                    label: 'Simpan',
                    icon: LucideIcons.check,
                    onPressed: () => Navigator.of(ctx).pop(true),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );

    if (saved == true && context.mounted) {
      final cleaned = urlCtrl.text.trim().replaceAll(RegExp(r'/+$'), '');
      if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
        await ref.read(authControllerProvider.notifier).updateApiBaseUrl(cleaned);
        if (!context.mounted) return;
        AppToast.show(
          context,
          message: 'Server API disimpan permanen ke $cleaned',
          variant: ToastVariant.success,
        );
      } else {
        AppToast.show(
          context,
          message: 'URL harus diawali http:// atau https://',
          variant: ToastVariant.error,
        );
      }
    }
  }

  Future<void> _showEditProfileSheet(BuildContext context, WidgetRef ref, UserModel user) async {
    final isTeacher = user.role == UserRole.teacher;
    final fullNameCtrl = TextEditingController(text: user.fullName);
    final displayNameCtrl = TextEditingController(text: user.displayName ?? '');
    final institutionCtrl = TextEditingController(text: user.institutionName ?? '');
    final specialtyOrGradeCtrl = TextEditingController(
      text: (isTeacher ? user.subjectSpecialty : user.gradeLevel) ?? '',
    );

    final saved = await showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (ctx) => SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Edit Profil', style: Theme.of(ctx).textTheme.titleLarge),
            const SizedBox(height: 14),
            InputField(
              controller: fullNameCtrl,
              label: 'Nama Lengkap',
              prefixIcon: LucideIcons.user,
            ),
            const SizedBox(height: 12),
            InputField(
              controller: displayNameCtrl,
              label: 'Nama Panggilan (Opsional)',
              hint: isTeacher ? 'Pak Budi' : 'Siti R.',
              prefixIcon: LucideIcons.badgeCheck,
            ),
            const SizedBox(height: 12),
            InputField(
              controller: institutionCtrl,
              label: 'Institusi / Sekolah',
              hint: 'SMA Negeri 1 Contoh',
              prefixIcon: LucideIcons.building2,
            ),
            const SizedBox(height: 12),
            InputField(
              controller: specialtyOrGradeCtrl,
              label: isTeacher ? 'Bidang Studi' : 'Tingkat / Kelas',
              hint: isTeacher ? 'Biologi' : 'Kelas XI IPA',
              prefixIcon: LucideIcons.bookOpen,
            ),
            const SizedBox(height: 18),
            PrimaryButton(
              label: 'Simpan Perubahan',
              icon: LucideIcons.save,
              onPressed: () => Navigator.of(ctx).pop(true),
            ),
          ],
        ),
      ),
    );

    if (saved != true || !context.mounted) return;
    if (fullNameCtrl.text.trim().length < 2) {
      AppToast.show(context, message: 'Nama lengkap minimal 2 karakter.', variant: ToastVariant.warning);
      return;
    }

    try {
      await ref.read(apiClientProvider).dio.patch<Map<String, dynamic>>(
        ApiPaths.profile,
        data: {
          'fullName': fullNameCtrl.text.trim(),
          if (displayNameCtrl.text.trim().isNotEmpty) 'displayName': displayNameCtrl.text.trim(),
          'institutionName':
              institutionCtrl.text.trim().isEmpty ? null : institutionCtrl.text.trim(),
          if (isTeacher)
            'subjectSpecialty': specialtyOrGradeCtrl.text.trim().isEmpty
                ? null
                : specialtyOrGradeCtrl.text.trim()
          else
            'gradeLevel': specialtyOrGradeCtrl.text.trim().isEmpty
                ? null
                : specialtyOrGradeCtrl.text.trim(),
        },
      );
      await ref.read(authControllerProvider.notifier).refreshCurrentUser();
      if (!context.mounted) return;
      AppToast.show(context, message: 'Profil berhasil diperbarui.', variant: ToastVariant.success);
    } on DioException catch (e) {
      if (!context.mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  Future<void> _showChangePasswordSheet(BuildContext context, WidgetRef ref) async {
    final currentCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    bool obscureCurrent = true;
    bool obscureNew = true;

    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Ubah Kata Sandi', style: Theme.of(ctx).textTheme.titleLarge),
              const SizedBox(height: 6),
              Text(
                'Kata sandi baru minimal 8 karakter dengan kombinasi huruf besar, huruf kecil, dan angka.',
                style: Theme.of(ctx).textTheme.bodyMedium,
              ),
              const SizedBox(height: 14),
              InputField(
                controller: currentCtrl,
                label: 'Kata Sandi Saat Ini',
                prefixIcon: LucideIcons.lock,
                obscureText: obscureCurrent,
                suffixIcon: IconButton(
                  onPressed: () => setSheetState(() => obscureCurrent = !obscureCurrent),
                  icon: Icon(obscureCurrent ? LucideIcons.eye : LucideIcons.eyeOff, size: 18),
                ),
              ),
              const SizedBox(height: 12),
              InputField(
                controller: newCtrl,
                label: 'Kata Sandi Baru',
                prefixIcon: LucideIcons.keyRound,
                obscureText: obscureNew,
                suffixIcon: IconButton(
                  onPressed: () => setSheetState(() => obscureNew = !obscureNew),
                  icon: Icon(obscureNew ? LucideIcons.eye : LucideIcons.eyeOff, size: 18),
                ),
              ),
              const SizedBox(height: 18),
              PrimaryButton(
                label: 'Simpan Kata Sandi Baru',
                icon: LucideIcons.check,
                onPressed: () => Navigator.of(ctx).pop(true),
              ),
            ],
          ),
        ),
      ),
    );

    if (confirmed != true || !context.mounted) return;
    final newPass = newCtrl.text;
    if (newPass.length < 8 ||
        !RegExp(r'[A-Z]').hasMatch(newPass) ||
        !RegExp(r'[a-z]').hasMatch(newPass) ||
        !RegExp(r'[0-9]').hasMatch(newPass)) {
      AppToast.show(
        context,
        message: 'Kata sandi baru harus minimal 8 karakter (huruf besar, kecil, dan angka).',
        variant: ToastVariant.warning,
      );
      return;
    }

    try {
      await ref.read(authControllerProvider.notifier).changePassword(
            currentPassword: currentCtrl.text,
            newPassword: newPass,
          );
      if (!context.mounted) return;
      AppToast.show(context, message: 'Kata sandi berhasil diperbarui.', variant: ToastVariant.success);
    } on AppFailure catch (f) {
      if (!context.mounted) return;
      AppToast.show(context, message: f.message, variant: ToastVariant.error);
    } on DioException catch (e) {
      if (!context.mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authControllerProvider).user;
    final themeMode = ref.watch(themeModeProvider);

    if (user == null) {
      return const LoadingState(message: 'Memuat profil...');
    }

    final isTeacher = user.role == UserRole.teacher;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Profil'),
        actions: [
          IconButton(
            onPressed: () => _showEditProfileSheet(context, ref, user),
            icon: const Icon(LucideIcons.pencil, size: 19),
            tooltip: 'Edit Profil',
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 30,
                    backgroundColor: AppColors.primary.withValues(alpha: 0.14),
                    child: Icon(
                      isTeacher ? LucideIcons.presentation : LucideIcons.graduationCap,
                      size: 28,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(user.fullName, style: Theme.of(context).textTheme.titleLarge),
                        const SizedBox(height: 4),
                        Text(user.email, style: Theme.of(context).textTheme.bodyMedium),
                        const SizedBox(height: 8),
                        SubjectBadge(
                          label: isTeacher ? 'Pengajar' : 'Siswa',
                          color: isTeacher ? AppColors.primary : AppColors.secondary,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(LucideIcons.sunMoon),
                  title: const Text('Tema Aplikasi'),
                  subtitle: Text(
                    themeMode == ThemeMode.dark
                        ? 'Mode Gelap'
                        : themeMode == ThemeMode.light
                            ? 'Mode Terang'
                            : 'Ikuti Sistem',
                  ),
                  trailing: SegmentedButton<ThemeMode>(
                    segments: const [
                      ButtonSegment(value: ThemeMode.light, icon: Icon(LucideIcons.sun, size: 16)),
                      ButtonSegment(value: ThemeMode.dark, icon: Icon(LucideIcons.moon, size: 16)),
                    ],
                    selected: {
                      themeMode == ThemeMode.dark ? ThemeMode.dark : ThemeMode.light,
                    },
                    onSelectionChanged: (s) {
                      ref.read(themeModeProvider.notifier).state = s.first;
                    },
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(LucideIcons.building2),
                  title: const Text('Institusi'),
                  subtitle: Text(user.institutionName ?? 'Belum diatur'),
                  trailing: const Icon(LucideIcons.chevronRight, size: 18),
                  onTap: () => _showEditProfileSheet(context, ref, user),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(LucideIcons.bookOpen),
                  title: Text(isTeacher ? 'Bidang Studi' : 'Tingkat Kelas'),
                  subtitle: Text(
                    (isTeacher ? user.subjectSpecialty : user.gradeLevel) ?? 'Belum diatur',
                  ),
                  trailing: const Icon(LucideIcons.chevronRight, size: 18),
                  onTap: () => _showEditProfileSheet(context, ref, user),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(LucideIcons.keyRound),
                  title: const Text('Ubah Kata Sandi'),
                  subtitle: const Text('Perbarui kata sandi keamanan akun Anda'),
                  trailing: const Icon(LucideIcons.chevronRight, size: 18),
                  onTap: () => _showChangePasswordSheet(context, ref),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(LucideIcons.server),
                  title: const Text('Server API'),
                  subtitle: Text(
                    ref.watch(apiBaseUrlProvider),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  trailing: const Icon(LucideIcons.chevronRight, size: 18),
                  onTap: () => _showServerConfigSheet(context, ref),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xl),
          SecondaryButton(
            label: 'Keluar dari Akun',
            icon: LucideIcons.logOut,
            onPressed: () async {
              final confirmed = await ConfirmationDialog.show(
                context,
                title: 'Keluar dari Akun',
                message: 'Anda akan keluar dari sesi saat ini pada perangkat ini.',
                confirmLabel: 'Keluar',
                isDestructive: true,
              );
              if (!confirmed || !context.mounted) return;
              await ref.read(authControllerProvider.notifier).logout();
              if (context.mounted) {
                AppToast.show(context, message: 'Anda telah keluar.', variant: ToastVariant.info);
              }
            },
          ),
        ],
      ),
    );
  }
}
