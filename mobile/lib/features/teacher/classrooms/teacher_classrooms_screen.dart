import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/errors/app_failure.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/app_cards.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/app_toast.dart';
import '../../../shared/models/models.dart';
import '../../../shared/providers/app_providers.dart';

final classroomsListProvider = FutureProvider.autoDispose<List<ClassroomModel>>((ref) async {
  try {
    final res = await ref.read(apiClientProvider).dio.get<Map<String, dynamic>>(ApiPaths.classrooms);
    final raw = (res.data?['data'] as List?) ?? const [];
    return raw
        .whereType<Map>()
        .map((e) => ClassroomModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  } on DioException catch (e) {
    throw AppFailure.fromDioError(e);
  }
});

class TeacherClassroomsScreen extends ConsumerStatefulWidget {
  const TeacherClassroomsScreen({super.key});

  @override
  ConsumerState<TeacherClassroomsScreen> createState() => _TeacherClassroomsScreenState();
}

class _TeacherClassroomsScreenState extends ConsumerState<TeacherClassroomsScreen> {
  Future<void> _openDetail(ClassroomModel cls) async {
    await Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute<void>(
        builder: (_) => TeacherClassroomDetailScreen(classroom: cls),
      ),
    );
    ref.invalidate(classroomsListProvider);
  }

  @override
  Widget build(BuildContext context) {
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
                title: 'Belum Ada Kelas Ditugaskan',
                description:
                    'Pembagian kelas, guru pengampu, dan anggota siswa diatur oleh Admin Sekolah / Waka Kurikulum.',
              );
            }

            return ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
              itemCount: classes.length,
              itemBuilder: (_, idx) {
                final cls = classes[idx];
                return Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(16),
                    onTap: () => _openDetail(cls),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(cls.name, style: Theme.of(context).textTheme.titleMedium),
                              ),
                              SubjectBadge(
                                label: cls.status,
                                color: cls.status == 'ACTIVE' ? AppColors.success : AppColors.warning,
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: [
                              SubjectBadge(label: cls.subject),
                              SubjectBadge(
                                label: '${cls.memberCount} siswa',
                                icon: LucideIcons.users,
                                color: AppColors.secondary,
                              ),
                              SubjectBadge(
                                label: '${cls.materialCount} materi',
                                icon: LucideIcons.layers,
                                color: AppColors.info,
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  'Dikelola oleh Admin Sekolah / Waka Kurikulum',
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              ),
                              IconButton(
                                onPressed: () => context.push('/teacher/analytics/${cls.id}'),
                                icon: const Icon(LucideIcons.chartColumn, size: 18),
                                tooltip: 'Analitik kelas',
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}

class TeacherClassroomDetailScreen extends ConsumerStatefulWidget {
  const TeacherClassroomDetailScreen({super.key, required this.classroom});

  final ClassroomModel classroom;

  @override
  ConsumerState<TeacherClassroomDetailScreen> createState() => _TeacherClassroomDetailScreenState();
}

class _TeacherClassroomDetailScreenState extends ConsumerState<TeacherClassroomDetailScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _members = const [];
  List<Map<String, dynamic>> _materials = const [];

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = ref.read(apiClientProvider).dio;
      final results = await Future.wait([
        api.get<Map<String, dynamic>>('${ApiPaths.classrooms}/${widget.classroom.id}/members'),
        api.get<Map<String, dynamic>>('${ApiPaths.classrooms}/${widget.classroom.id}/materials'),
      ]);
      final rawMembers = (results[0].data?['data'] as List?) ?? const [];
      final rawMaterials = (results[1].data?['data'] as List?) ?? const [];
      _members = rawMembers.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      _materials = rawMaterials.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } on DioException catch (e) {
      _error = AppFailure.fromDioError(e).message;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleMaterialVisibility(Map<String, dynamic> mat) async {
    final id = mat['id'].toString();
    final nextVisible = mat['isVisible'] != true;
    try {
      await ref.read(apiClientProvider).dio.patch<void>(
        '${ApiPaths.classrooms}/${widget.classroom.id}/materials/$id',
        data: {'isVisible': nextVisible},
      );
      await _loadAll();
      if (!mounted) return;
      AppToast.show(
        context,
        message: nextVisible ? 'Materi ditampilkan ke siswa.' : 'Materi disembunyikan dari siswa.',
        variant: ToastVariant.info,
      );
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  Future<void> _deleteMaterial(String matId, String title) async {
    final ok = await ConfirmationDialog.show(
      context,
      title: 'Tarik Materi dari Kelas',
      message: 'Materi "$title" akan dihapus dari daftar materi kelas ini.',
      confirmLabel: 'Tarik',
      isDestructive: true,
    );
    if (!ok) return;

    try {
      await ref
          .read(apiClientProvider)
          .dio
          .delete<void>('${ApiPaths.classrooms}/${widget.classroom.id}/materials/$matId');
      await _loadAll();
      if (!mounted) return;
      AppToast.show(context, message: 'Materi ditarik dari kelas.', variant: ToastVariant.success);
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: Text(widget.classroom.name),
          actions: [
            IconButton(
              onPressed: () => context.push('/teacher/analytics/${widget.classroom.id}'),
              icon: const Icon(LucideIcons.chartColumn),
              tooltip: 'Analitik Kelas',
            ),
          ],
          bottom: TabBar(
            tabs: [
              Tab(text: 'Siswa (${_members.length})'),
              Tab(text: 'Materi (${_materials.length})'),
            ],
          ),
        ),
        body: SafeArea(
          top: false,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Card(
                  child: ListTile(
                    leading: const Icon(LucideIcons.shieldCheck, color: AppColors.primary),
                    title: Text(
                      '${widget.classroom.subject} • ${widget.classroom.status}',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text(
                      'Daftar siswa dan struktur kelas dikelola oleh Admin Sekolah / Waka Kurikulum.',
                    ),
                  ),
                ),
              ),
              Expanded(
                child: _loading
                    ? const LoadingState(message: 'Memuat detail kelas...')
                    : _error != null
                        ? ErrorState(message: _error!, onRetry: _loadAll)
                        : TabBarView(
                            children: [
                              RefreshIndicator(
                                onRefresh: _loadAll,
                                child: _members.isEmpty
                                    ? const EmptyState(
                                        icon: LucideIcons.users,
                                        title: 'Belum Ada Siswa',
                                        description:
                                            'Siswa akan muncul setelah ditempatkan oleh Admin Sekolah / Waka Kurikulum.',
                                      )
                                    : ListView.builder(
                                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                                        itemCount: _members.length,
                                        itemBuilder: (_, i) {
                                          final m = _members[i];
                                          final st = (m['student'] as Map<String, dynamic>?) ?? {};
                                          final prof =
                                              (st['profile'] as Map<String, dynamic>?) ?? {};
                                          final name =
                                              (prof['fullName'] ?? st['email'] ?? 'Siswa').toString();
                                          return Card(
                                            margin: const EdgeInsets.only(bottom: 10),
                                            child: ListTile(
                                              leading: CircleAvatar(
                                                backgroundColor:
                                                    AppColors.secondary.withValues(alpha: 0.14),
                                                child: const Icon(LucideIcons.user,
                                                    size: 18, color: AppColors.secondary),
                                              ),
                                              title: Text(name),
                                              subtitle: Text((st['email'] ?? '').toString()),
                                            ),
                                          );
                                        },
                                      ),
                              ),
                              RefreshIndicator(
                                onRefresh: _loadAll,
                                child: _materials.isEmpty
                                    ? const EmptyState(
                                        icon: LucideIcons.layers,
                                        title: 'Belum Ada Materi Kelas',
                                        description:
                                            'Bagikan konten AI dari Editor Konten agar tampil di kelas ini.',
                                      )
                                    : ListView.builder(
                                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                                        itemCount: _materials.length,
                                        itemBuilder: (_, i) {
                                          final mat = _materials[i];
                                          final content =
                                              (mat['content'] as Map<String, dynamic>?) ?? {};
                                          final visible = mat['isVisible'] != false;
                                          final title = (mat['title'] ?? '').toString();
                                          return Card(
                                            margin: const EdgeInsets.only(bottom: 10),
                                            child: ListTile(
                                              title: Text(title),
                                              subtitle: Text(
                                                '${content['contentType'] ?? 'MATERI'} • ${visible ? 'Tampil ke siswa' : 'Disembunyikan'}',
                                              ),
                                              trailing: Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  IconButton(
                                                    onPressed: () => _toggleMaterialVisibility(mat),
                                                    icon: Icon(
                                                      visible ? LucideIcons.eye : LucideIcons.eyeOff,
                                                      size: 18,
                                                    ),
                                                    tooltip: visible ? 'Sembunyikan' : 'Tampilkan',
                                                  ),
                                                  IconButton(
                                                    onPressed: () =>
                                                        _deleteMaterial(mat['id'].toString(), title),
                                                    icon: const Icon(LucideIcons.trash2, size: 18),
                                                    tooltip: 'Tarik dari kelas',
                                                  ),
                                                ],
                                              ),
                                            ),
                                          );
                                        },
                                      ),
                              ),
                            ],
                          ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
