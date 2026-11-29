import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../core/errors/app_failure.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_buttons.dart';
import '../../core/widgets/app_inputs.dart';
import '../../core/widgets/app_toast.dart';
import '../../shared/providers/app_providers.dart';

class ForceChangePasswordScreen extends ConsumerStatefulWidget {
  const ForceChangePasswordScreen({super.key});

  @override
  ConsumerState<ForceChangePasswordScreen> createState() =>
      _ForceChangePasswordScreenState();
}

class _ForceChangePasswordScreenState
    extends ConsumerState<ForceChangePasswordScreen> {
  final _currentCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();
  bool _obscureCurrent = true;
  bool _obscureNew = true;
  bool _submitting = false;

  @override
  void dispose() {
    _currentCtrl.dispose();
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  bool get _hasMinLen => _newCtrl.text.length >= 8;
  bool get _hasUpper => RegExp(r'[A-Z]').hasMatch(_newCtrl.text);
  bool get _hasLower => RegExp(r'[a-z]').hasMatch(_newCtrl.text);
  bool get _hasDigit => RegExp(r'[0-9]').hasMatch(_newCtrl.text);

  Future<void> _submit() async {
    final currentPwd = _currentCtrl.text;
    final newPwd = _newCtrl.text;
    final confirmPwd = _confirmCtrl.text;

    if (currentPwd.isEmpty) {
      AppToast.show(
        context,
        message: 'Masukkan kata sandi sementara saat ini.',
        variant: ToastVariant.warning,
      );
      return;
    }
    if (!_hasMinLen || !_hasUpper || !_hasLower || !_hasDigit) {
      AppToast.show(
        context,
        message:
            'Kata sandi baru minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.',
        variant: ToastVariant.warning,
      );
      return;
    }
    if (newPwd != confirmPwd) {
      AppToast.show(
        context,
        message: 'Konfirmasi kata sandi baru tidak cocok.',
        variant: ToastVariant.warning,
      );
      return;
    }
    if (newPwd == currentPwd) {
      AppToast.show(
        context,
        message: 'Kata sandi pribadi harus berbeda dari kata sandi sementara.',
        variant: ToastVariant.warning,
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      await ref.read(authControllerProvider.notifier).changePassword(
            currentPassword: currentPwd,
            newPassword: newPwd,
          );
      if (!mounted) return;
      AppToast.show(
        context,
        message: 'Kata sandi pribadi berhasil disimpan. Akun Anda kini aman.',
        variant: ToastVariant.success,
      );
    } on AppFailure catch (f) {
      if (!mounted) return;
      AppToast.show(context, message: f.message, variant: ToastVariant.error);
    } catch (_) {
      if (!mounted) return;
      AppToast.show(
        context,
        message: 'Gagal memperbarui kata sandi. Coba lagi.',
        variant: ToastVariant.error,
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Widget _ruleRow(String label, bool met) {
    final color = met
        ? AppColors.success
        : Theme.of(context).colorScheme.onSurfaceVariant;
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        children: [
          Icon(
            met ? LucideIcons.circleCheck : LucideIcons.circle,
            size: 15,
            color: color,
          ),
          const SizedBox(width: 8),
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: met ? FontWeight.w600 : FontWeight.w400,
              color: color,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authControllerProvider).user;
    return PopScope(
      canPop: false,
      child: Scaffold(
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: 12),
                Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: AppColors.primary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: const Icon(
                    LucideIcons.shieldCheck,
                    color: AppColors.primary,
                    size: 28,
                  ),
                ),
                const SizedBox(height: 18),
                Text(
                  'Buat Kata Sandi Pribadi',
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Demi privasi akun Anda (UU PDP), ganti kata sandi sementara dari admin sekolah menjadi kata sandi pribadi yang hanya Anda ketahui.',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                if (user != null) ...[
                  const SizedBox(height: 14),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          const Icon(LucideIcons.userCheck,
                              size: 18, color: AppColors.primary),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  user.fullName,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700, fontSize: 13),
                                ),
                                Text(
                                  user.email,
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 18),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        InputField(
                          controller: _currentCtrl,
                          label: 'Kata Sandi Sementara Saat Ini',
                          prefixIcon: LucideIcons.lock,
                          obscureText: _obscureCurrent,
                          suffixIcon: IconButton(
                            onPressed: () =>
                                setState(() => _obscureCurrent = !_obscureCurrent),
                            icon: Icon(
                              _obscureCurrent
                                  ? LucideIcons.eye
                                  : LucideIcons.eyeOff,
                              size: 18,
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        InputField(
                          controller: _newCtrl,
                          label: 'Kata Sandi Pribadi Baru',
                          prefixIcon: LucideIcons.keyRound,
                          obscureText: _obscureNew,
                          onChanged: (_) => setState(() {}),
                          suffixIcon: IconButton(
                            onPressed: () =>
                                setState(() => _obscureNew = !_obscureNew),
                            icon: Icon(
                              _obscureNew ? LucideIcons.eye : LucideIcons.eyeOff,
                              size: 18,
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),
                        _ruleRow('Minimal 8 karakter', _hasMinLen),
                        _ruleRow('Mengandung huruf kapital (A-Z)', _hasUpper),
                        _ruleRow('Mengandung huruf kecil (a-z)', _hasLower),
                        _ruleRow('Mengandung angka (0-9)', _hasDigit),
                        const SizedBox(height: 10),
                        InputField(
                          controller: _confirmCtrl,
                          label: 'Ulangi Kata Sandi Baru',
                          prefixIcon: LucideIcons.checkCheck,
                          obscureText: _obscureNew,
                        ),
                        const SizedBox(height: 18),
                        PrimaryButton(
                          label: _submitting
                              ? 'Menyimpan...'
                              : 'Simpan & Lanjutkan ke Aplikasi',
                          icon: LucideIcons.shieldCheck,
                          isLoading: _submitting,
                          onPressed: _submitting ? null : _submit,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                Center(
                  child: TextButton.icon(
                    onPressed: _submitting
                        ? null
                        : () =>
                            ref.read(authControllerProvider.notifier).logout(),
                    icon: const Icon(LucideIcons.logOut, size: 16),
                    label: const Text('Keluar dari Akun Ini'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
