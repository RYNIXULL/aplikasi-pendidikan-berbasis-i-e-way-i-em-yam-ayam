import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/errors/app_failure.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/app_cards.dart';
import '../../../core/widgets/app_states.dart';
import '../../teacher/classrooms/teacher_classrooms_screen.dart';

class StudentClassroomsScreen extends ConsumerWidget {
  const StudentClassroomsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncClasses = ref.watch(classroomsListProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Kelas Saya'),
      ),
      body: RefreshIndicator(
        onRefresh: () async => ref.invalidate(classroomsListProvider),
        child: asyncClasses.when(
          loading: () => const LoadingState(message: 'Memuat daftar kelas...'),
          error: (err, _) => ErrorState(
            message: err is AppFailure ? err.message : err.toString(),
            onRetry: () => ref.invalidate(classroomsListProvider),
          ),
          data: (classes) {
            if (classes.isEmpty) {
              return const EmptyState(
                icon: LucideIcons.school,
                title: 'Belum Terdaftar di Kelas',
                description:
                    'Penempatan kelas Anda dikelola oleh Admin Sekolah / Waka Kurikulum. Hubungi sekolah bila kelas belum tampil.',
              );
            }
            return ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
              itemCount: classes.length,
              itemBuilder: (_, idx) {
                final cls = classes[idx];
                return ContentCard(
                  title: cls.name,
                  contentTypeLabel: cls.subject,
                  statusLabel: '${cls.materialCount} materi',
                  statusColor: AppColors.secondary,
                  subtitle: cls.description ?? 'Ketuk untuk membuka materi kelas',
                  onTap: () => context.go('/student/learning'),
                );
              },
            );
          },
        ),
      ),
    );
  }
}
