import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/errors/app_failure.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/app_buttons.dart';
import '../../../core/widgets/app_cards.dart';
import '../../../core/widgets/app_inputs.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/app_toast.dart';
import '../../../shared/models/models.dart';
import '../../../shared/providers/app_providers.dart';
import '../ai_generator/teacher_ai_generator_screen.dart';
import '../classrooms/teacher_classrooms_screen.dart';
import '../dashboard/teacher_dashboard_screen.dart';

class TeacherContentEditorScreen extends ConsumerStatefulWidget {
  const TeacherContentEditorScreen({super.key, required this.contentId});

  final String contentId;

  @override
  ConsumerState<TeacherContentEditorScreen> createState() => _TeacherContentEditorScreenState();
}

class _TeacherContentEditorScreenState extends ConsumerState<TeacherContentEditorScreen> {
  final _titleCtrl = TextEditingController();
  final _payloadCtrl = TextEditingController();
  final _noteCtrl = TextEditingController();

  bool _loading = true;
  bool _saving = false;
  bool _sharing = false;
  bool _exportingPptx = false;
  bool _showJsonEditor = false;
  String? _error;
  Map<String, dynamic>? _content;
  Map<String, dynamic> _parsedPayload = const {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _payloadCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ref
          .read(apiClientProvider)
          .dio
          .get<Map<String, dynamic>>('${ApiPaths.contents}/${widget.contentId}');
      final data = (res.data?['data'] as Map<String, dynamic>?) ?? {};
      final currentVer = data['currentVersion'] as Map<String, dynamic>?;
      final payloadMap = currentVer?['payload'] is Map
          ? Map<String, dynamic>.from(currentVer!['payload'] as Map)
          : <String, dynamic>{};
      _content = data;
      _parsedPayload = payloadMap;
      _titleCtrl.text = (data['title'] ?? '').toString();
      _payloadCtrl.text = const JsonEncoder.withIndent('  ').convert(payloadMap);
    } on DioException catch (e) {
      _error = AppFailure.fromDioError(e).message;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _saveVersion() async {
    Map<String, dynamic> parsedPayload;
    try {
      parsedPayload = jsonDecode(_payloadCtrl.text) as Map<String, dynamic>;
    } catch (_) {
      AppToast.show(context, message: 'Format struktur JSON tidak valid.', variant: ToastVariant.error);
      return;
    }

    setState(() => _saving = true);
    try {
      await ref.read(apiClientProvider).dio.patch<Map<String, dynamic>>(
        '${ApiPaths.contents}/${widget.contentId}',
        data: {
          'title': _titleCtrl.text.trim(),
          'payload': parsedPayload,
          if (_noteCtrl.text.trim().isNotEmpty) 'changeNote': _noteCtrl.text.trim(),
        },
      );
      _noteCtrl.clear();
      ref.invalidate(teacherContentsProvider);
      await _load();
      if (!mounted) return;
      AppToast.show(context, message: 'Versi baru berhasil disimpan.', variant: ToastVariant.success);
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _approveContent() async {
    final ok = await ConfirmationDialog.show(
      context,
      title: 'Setujui Konten AI',
      message:
          'Dengan menyetujui, versi saat ini dinyatakan layak dan dapat dibagikan ke kelas siswa.',
      confirmLabel: 'Setujui Konten',
    );
    if (!ok) return;

    try {
      await ref.read(apiClientProvider).dio.post<Map<String, dynamic>>(
            '${ApiPaths.contents}/${widget.contentId}/approve',
          );
      ref.invalidate(teacherContentsProvider);
      ref.invalidate(teacherDashboardProvider);
      await _load();
      if (!mounted) return;
      AppToast.show(
        context,
        message: 'Konten disetujui. Sekarang Anda dapat membagikannya ke kelas.',
        variant: ToastVariant.success,
      );
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  Future<void> _showVersionHistory() async {
    List<Map<String, dynamic>> versions;
    try {
      final res = await ref
          .read(apiClientProvider)
          .dio
          .get<Map<String, dynamic>>('${ApiPaths.contents}/${widget.contentId}/versions');
      final raw = (res.data?['data'] as List?) ?? const [];
      versions = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
      return;
    }

    if (!mounted) return;
    final currentVersionId = _content?['currentVersionId']?.toString();

    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.6,
        builder: (_, scrollCtrl) => ListView(
          controller: scrollCtrl,
          padding: const EdgeInsets.all(20),
          children: [
            Text('Riwayat Versi Konten', style: Theme.of(ctx).textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(
              'Anda dapat memulihkan versi sebelumnya sebagai versi aktif baru.',
              style: Theme.of(ctx).textTheme.bodyMedium,
            ),
            const SizedBox(height: 14),
            if (versions.isEmpty)
              const EmptyState(
                icon: LucideIcons.history,
                title: 'Belum Ada Riwayat',
                description: 'Versi konten akan tercatat di sini setiap kali Anda menyimpan revisi.',
              )
            else
              ...versions.map((v) {
                final vId = v['id'].toString();
                final isCurrent = vId == currentVersionId;
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: AppColors.primary.withValues(alpha: 0.12),
                      child: Text('v${v['versionNumber'] ?? '?'}',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                    ),
                    title: Text((v['changeNote'] ?? v['origin'] ?? 'Versi tersimpan').toString()),
                    subtitle: Text('Asal: ${(v['origin'] ?? 'AI_GENERATED')}'),
                    trailing: isCurrent
                        ? const SubjectBadge(label: 'AKTIF', color: AppColors.success)
                        : TextButton(
                            onPressed: () async {
                              Navigator.of(ctx).pop();
                              await _restoreVersion(vId, (v['versionNumber'] ?? '').toString());
                            },
                            child: const Text('Pulihkan'),
                          ),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }

  Future<void> _restoreVersion(String versionId, String versionLabel) async {
    final ok = await ConfirmationDialog.show(
      context,
      title: 'Pulihkan Versi v$versionLabel',
      message: 'Versi v$versionLabel akan disalin menjadi versi terbaru dengan status IN_REVIEW.',
      confirmLabel: 'Pulihkan',
    );
    if (!ok) return;

    try {
      await ref
          .read(apiClientProvider)
          .dio
          .post<Map<String, dynamic>>('${ApiPaths.contents}/${widget.contentId}/versions/$versionId/restore');
      ref.invalidate(teacherContentsProvider);
      await _load();
      if (!mounted) return;
      AppToast.show(context, message: 'Versi v$versionLabel berhasil dipulihkan.', variant: ToastVariant.success);
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  Future<void> _exportPptx() async {
    setState(() => _exportingPptx = true);
    try {
      final res = await ref
          .read(apiClientProvider)
          .dio
          .post<Map<String, dynamic>>('${ApiPaths.contents}/${widget.contentId}/export/pptx');
      final data = (res.data?['data'] as Map<String, dynamic>?) ?? {};
      final url = (data['downloadUrl'] ?? '').toString();
      final slides = data['slideCount'] ?? '-';
      final sizeKb = ((data['sizeBytes'] as num?)?.toDouble() ?? 0) / 1024;

      if (!mounted) return;
      await showModalBottomSheet<void>(
        context: context,
        useRootNavigator: true,
        builder: (ctx) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Ekspor PowerPoint (.pptx) Siap', style: Theme.of(ctx).textTheme.titleLarge),
                const SizedBox(height: 8),
                Text(
                  '$slides slide • ${sizeKb.toStringAsFixed(1)} KB (tautan berlaku 5 menit).',
                  style: Theme.of(ctx).textTheme.bodyMedium,
                ),
                const SizedBox(height: 14),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Theme.of(ctx).colorScheme.primary.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: SelectableText(url, style: const TextStyle(fontSize: 12)),
                ),
                const SizedBox(height: 16),
                PrimaryButton(
                  label: 'Salin Tautan Unduhan PPTX',
                  icon: LucideIcons.copy,
                  onPressed: () {
                    Clipboard.setData(ClipboardData(text: url));
                    Navigator.of(ctx).pop();
                    AppToast.show(
                      context,
                      message: 'Tautan unduhan PPTX disalin ke papan klip.',
                      variant: ToastVariant.success,
                    );
                  },
                ),
              ],
            ),
          ),
        ),
      );
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    } finally {
      if (mounted) setState(() => _exportingPptx = false);
    }
  }

  Future<List<ClassroomModel>> _fetchTeacherClassrooms() async {
    final res = await ref.read(apiClientProvider).dio.get<Map<String, dynamic>>(ApiPaths.classrooms);
    final raw = (res.data?['data'] as List?) ?? const [];
    return raw
        .whereType<Map>()
        .map((e) => ClassroomModel.fromJson(Map<String, dynamic>.from(e)))
        .where((c) => c.status == 'ACTIVE')
        .toList();
  }

  Future<void> _openShareToClassSheet() async {
    final status = (_content?['status'] ?? 'DRAFT').toString();
    final type = (_content?['contentType'] ?? '').toString();
    final isApproved = status == 'APPROVED' || status == 'PUBLISHED';

    if (!isApproved) {
      AppToast.show(
        context,
        message: 'Tekan "Setujui Konten" terlebih dahulu sebelum membagikan ke kelas.',
        variant: ToastVariant.warning,
      );
      return;
    }

    setState(() => _sharing = true);
    List<ClassroomModel> classrooms;
    try {
      classrooms = await _fetchTeacherClassrooms();
    } on DioException catch (e) {
      if (mounted) {
        AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
        setState(() => _sharing = false);
      }
      return;
    } finally {
      if (mounted) setState(() => _sharing = false);
    }

    if (!mounted) return;
    if (classrooms.isEmpty) {
      AppToast.show(
        context,
        message: 'Belum ada kelas aktif. Buat kelas terlebih dahulu di tab Kelas.',
        variant: ToastVariant.warning,
      );
      return;
    }

    if (type == 'QUIZ') {
      await _showShareQuizSheet(classrooms);
    } else {
      await _showShareMaterialSheet(classrooms);
    }
  }

  Future<void> _showShareMaterialSheet(List<ClassroomModel> classrooms) async {
    String selectedClassId = classrooms.first.id;
    final titleCtrl = TextEditingController(text: _titleCtrl.text.trim());
    final descCtrl = TextEditingController();

    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Bagikan Materi ke Kelas', style: Theme.of(ctx).textTheme.titleLarge),
              const SizedBox(height: 6),
              Text(
                'Materi akan langsung tampil di tab Belajar & Game milik siswa pada kelas terpilih.',
                style: Theme.of(ctx).textTheme.bodyMedium,
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                isExpanded: true,
                value: selectedClassId,
                decoration: const InputDecoration(
                  labelText: 'Pilih Kelas Tujuan',
                  prefixIcon: Icon(LucideIcons.school, size: 18),
                ),
                items: classrooms
                    .map((c) => DropdownMenuItem(
                          value: c.id,
                          child: Text('${c.name} (${c.joinCode})', overflow: TextOverflow.ellipsis),
                        ))
                    .toList(),
                onChanged: (v) {
                  if (v != null) setSheetState(() => selectedClassId = v);
                },
              ),
              const SizedBox(height: 12),
              InputField(
                controller: titleCtrl,
                label: 'Judul di Kelas',
                prefixIcon: LucideIcons.type,
              ),
              const SizedBox(height: 12),
              InputField(
                controller: descCtrl,
                label: 'Catatan untuk Siswa (Opsional)',
                hint: 'Pelajari sebelum pertemuan minggu depan',
                prefixIcon: LucideIcons.fileText,
              ),
              const SizedBox(height: 18),
              PrimaryButton(
                label: 'Bagikan ke Kelas Sekarang',
                icon: LucideIcons.send,
                onPressed: () => Navigator.of(ctx).pop(true),
              ),
            ],
          ),
        ),
      ),
    );

    if (confirmed != true) return;

    setState(() => _sharing = true);
    try {
      await ref.read(apiClientProvider).dio.post<Map<String, dynamic>>(
        '${ApiPaths.classrooms}/$selectedClassId/materials',
        data: {
          'contentId': widget.contentId,
          if (titleCtrl.text.trim().length >= 2) 'title': titleCtrl.text.trim(),
          if (descCtrl.text.trim().isNotEmpty) 'description': descCtrl.text.trim(),
        },
      );
      ref.invalidate(classroomsListProvider);
      ref.invalidate(teacherContentsProvider);
      ref.invalidate(teacherDashboardProvider);
      await _load();
      if (!mounted) return;
      AppToast.show(
        context,
        message: 'Materi berhasil dibagikan ke kelas siswa.',
        variant: ToastVariant.success,
      );
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  Future<void> _showShareQuizSheet(List<ClassroomModel> classrooms) async {
    String selectedClassId = classrooms.first.id;
    String assessmentType = 'SELF_QUIZ';
    int maxAttempts = 1;
    bool publishNow = true;
    final titleCtrl = TextEditingController(text: _titleCtrl.text.trim());
    final durationMinCtrl = TextEditingController(text: '15');
    final passingScoreCtrl = TextEditingController(text: '70');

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
              Text('Bagikan Kuis / Ujian ke Kelas', style: Theme.of(ctx).textTheme.titleLarge),
              const SizedBox(height: 6),
              Text(
                'Soal dari draf AI akan disalin menjadi evaluasi kelas dan langsung muncul di tab Tugas siswa.',
                style: Theme.of(ctx).textTheme.bodyMedium,
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                isExpanded: true,
                value: selectedClassId,
                decoration: const InputDecoration(
                  labelText: 'Pilih Kelas Tujuan',
                  prefixIcon: Icon(LucideIcons.school, size: 18),
                ),
                items: classrooms
                    .map((c) => DropdownMenuItem(
                          value: c.id,
                          child: Text('${c.name} (${c.joinCode})', overflow: TextOverflow.ellipsis),
                        ))
                    .toList(),
                onChanged: (v) {
                  if (v != null) setSheetState(() => selectedClassId = v);
                },
              ),
              const SizedBox(height: 12),
              InputField(
                controller: titleCtrl,
                label: 'Judul Kuis / Ujian',
                prefixIcon: LucideIcons.clipboardList,
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      isExpanded: true,
                      value: assessmentType,
                      decoration: const InputDecoration(labelText: 'Jenis Evaluasi'),
                      items: const [
                        DropdownMenuItem(value: 'SELF_QUIZ', child: Text('Kuis Mandiri')),
                        DropdownMenuItem(value: 'EXAM', child: Text('Ujian')),
                        DropdownMenuItem(value: 'ASSIGNMENT', child: Text('Tugas')),
                      ],
                      onChanged: (v) {
                        if (v != null) setSheetState(() => assessmentType = v);
                      },
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DropdownButtonFormField<int>(
                      isExpanded: true,
                      value: maxAttempts,
                      decoration: const InputDecoration(labelText: 'Kesempatan'),
                      items: const [1, 2, 3, 5]
                          .map((n) => DropdownMenuItem(value: n, child: Text('$n kali')))
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setSheetState(() => maxAttempts = v);
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: InputField(
                      controller: durationMinCtrl,
                      label: 'Durasi (Menit)',
                      hint: '15',
                      prefixIcon: LucideIcons.clock,
                      keyboardType: TextInputType.number,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: InputField(
                      controller: passingScoreCtrl,
                      label: 'KKM (%)',
                      hint: '70',
                      prefixIcon: LucideIcons.award,
                      keyboardType: TextInputType.number,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Langsung terbitkan ke siswa sekarang'),
                subtitle: const Text('Jika nonaktif, tersimpan sebagai DRAFT di tab Evaluasi'),
                value: publishNow,
                onChanged: (v) => setSheetState(() => publishNow = v),
              ),
              const SizedBox(height: 12),
              PrimaryButton(
                label: publishNow ? 'Buat & Terbitkan ke Siswa' : 'Simpan sebagai Draf Evaluasi',
                icon: LucideIcons.send,
                onPressed: () => Navigator.of(ctx).pop(true),
              ),
            ],
          ),
        ),
      ),
    );

    if (confirmed != true) return;

    final title = titleCtrl.text.trim().length >= 2 ? titleCtrl.text.trim() : _titleCtrl.text.trim();
    final minutes = int.tryParse(durationMinCtrl.text.trim());
    final passing = double.tryParse(passingScoreCtrl.text.trim()) ?? 70;

    setState(() => _sharing = true);
    try {
      final api = ref.read(apiClientProvider).dio;
      final createRes = await api.post<Map<String, dynamic>>(
        '${ApiPaths.classrooms}/$selectedClassId/assessments',
        data: {
          'sourceContentId': widget.contentId,
          'title': title,
          'assessmentType': assessmentType,
          if (minutes != null && minutes > 0) 'timeLimitSeconds': minutes * 60,
          'maxAttempts': maxAttempts,
          'passingScore': passing.clamp(0, 100),
          'showExplanations': true,
        },
      );
      final created = (createRes.data?['data'] as Map<String, dynamic>?) ?? {};
      final assessmentId = created['id']?.toString();

      if (publishNow && assessmentId != null && assessmentId.isNotEmpty) {
        await api.post<void>('${ApiPaths.assessments}/$assessmentId/publish');
      }

      ref.invalidate(classroomsListProvider);
      ref.invalidate(teacherContentsProvider);
      ref.invalidate(teacherDashboardProvider);
      if (!mounted) return;
      AppToast.show(
        context,
        message: publishNow
            ? 'Kuis berhasil dibagikan & diterbitkan ke kelas siswa.'
            : 'Draf evaluasi dibuat. Anda dapat menerbitkannya dari tab Evaluasi.',
        variant: ToastVariant.success,
      );
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = (_content?['status'] ?? 'DRAFT').toString();
    final type = (_content?['contentType'] ?? '').toString();
    final isApproved = status == 'APPROVED' || status == 'PUBLISHED';
    final isQuiz = type == 'QUIZ';
    final isPresentation = type == 'PRESENTATION';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Editor & Review Konten'),
        actions: [
          if (!_loading && _content != null)
            IconButton(
              onPressed: () => context.push(
                '/teacher/content/${widget.contentId}/view',
                extra: _content,
              ),
              icon: const Icon(LucideIcons.eye),
              tooltip: 'Lihat Hasil Penuh',
            ),
          if (isPresentation)
            IconButton(
              onPressed: _exportingPptx ? null : _exportPptx,
              icon: const Icon(LucideIcons.download),
              tooltip: 'Ekspor PPTX',
            ),
          IconButton(
            onPressed: _loading ? null : _showVersionHistory,
            icon: const Icon(LucideIcons.history),
            tooltip: 'Riwayat Versi',
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: _loading
            ? const LoadingState(message: 'Memuat konten...')
            : _error != null
                ? ErrorState(message: _error!, onRetry: _load)
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 40),
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          SubjectBadge(label: type, color: AppColors.secondary),
                          SubjectBadge(
                            label: status,
                            color: isApproved ? AppColors.success : AppColors.warning,
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      InputField(
                        controller: _titleCtrl,
                        label: 'Judul Konten',
                        prefixIcon: LucideIcons.type,
                      ),
                      const SizedBox(height: 12),
                      SegmentedButton<bool>(
                        segments: const [
                          ButtonSegment(
                            value: false,
                            label: Text('Pratinjau Visual'),
                            icon: Icon(LucideIcons.eye, size: 16),
                          ),
                          ButtonSegment(
                            value: true,
                            label: Text('Editor JSON'),
                            icon: Icon(LucideIcons.code, size: 16),
                          ),
                        ],
                        selected: {_showJsonEditor},
                        onSelectionChanged: (s) {
                          final toJson = s.first;
                          if (!toJson) {
                            try {
                              final decoded = jsonDecode(_payloadCtrl.text);
                              if (decoded is Map) {
                                _parsedPayload = Map<String, dynamic>.from(decoded);
                              }
                            } catch (_) {
                              // keep last valid parsed payload for visual preview
                            }
                          }
                          setState(() => _showJsonEditor = toJson);
                        },
                      ),
                      const SizedBox(height: 14),
                      if (!_showJsonEditor) ...[
                        if (isPresentation) ...[
                          PrimaryButton(
                            label: 'Lihat Slide Interaktif (Tanpa Download)',
                            icon: LucideIcons.presentation,
                            onPressed: () => context.push(
                              '/teacher/content/${widget.contentId}/view',
                              extra: _content,
                            ),
                          ),
                          const SizedBox(height: 12),
                        ],
                        _ContentVisualPreview(contentType: type, payload: _parsedPayload),
                        if (isPresentation) ...[
                          const SizedBox(height: 12),
                          SecondaryButton(
                            label: _exportingPptx
                                ? 'Mengekspor PPTX...'
                                : 'Ekspor ke File PowerPoint (.pptx)',
                            icon: LucideIcons.download,
                            onPressed: _exportingPptx ? null : _exportPptx,
                          ),
                        ],
                      ] else ...[
                        InputField(
                          controller: _noteCtrl,
                          label: 'Catatan Revisi (Opsional)',
                          hint: 'Contoh: Perbaikan distraktor soal nomor 3',
                          prefixIcon: LucideIcons.filePenLine,
                        ),
                        const SizedBox(height: 12),
                        InputField(
                          controller: _payloadCtrl,
                          label: 'Konten Terstruktur (JSON Tervalidasi)',
                          maxLines: 14,
                        ),
                      ],
                      const SizedBox(height: 18),
                      Row(
                        children: [
                          Expanded(
                            child: SecondaryButton(
                              label: 'Simpan Versi',
                              icon: LucideIcons.save,
                              onPressed: _saving ? null : _saveVersion,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: PrimaryButton(
                              label: isApproved ? 'Setujui Ulang' : 'Setujui Konten',
                              icon: LucideIcons.checkCheck,
                              isLoading: _saving,
                              onPressed: _approveContent,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Icon(
                                    LucideIcons.send,
                                    size: 18,
                                    color: isApproved ? AppColors.secondary : AppColors.warning,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    isQuiz ? 'Distribusi Kuis & Ujian' : 'Distribusi ke Kelas Siswa',
                                    style: Theme.of(context).textTheme.titleMedium,
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                isApproved
                                    ? (isQuiz
                                        ? 'Konten sudah disetujui. Bagikan sebagai kuis atau ujian berwaktu ke kelas tujuan.'
                                        : 'Konten sudah disetujui. Bagikan agar muncul di menu Belajar siswa.')
                                    : 'Setujui konten terlebih dahulu agar dapat dibagikan ke kelas siswa.',
                                style: Theme.of(context).textTheme.bodyMedium,
                              ),
                              const SizedBox(height: 12),
                              PrimaryButton(
                                label: isQuiz
                                    ? 'Bagikan sebagai Kuis / Ujian ke Kelas'
                                    : 'Bagikan Materi ke Kelas',
                                icon: LucideIcons.send,
                                isLoading: _sharing,
                                onPressed: _sharing ? null : _openShareToClassSheet,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}

class _ContentVisualPreview extends StatelessWidget {
  const _ContentVisualPreview({required this.contentType, required this.payload});

  final String contentType;
  final Map<String, dynamic> payload;

  String _pageLabel(dynamic ref) {
    if (ref is Map && ref['page'] != null) return 'Hal. ${ref['page']}';
    return '';
  }

  @override
  Widget build(BuildContext context) {
    switch (contentType) {
      case 'QUIZ':
        final questions = (payload['questions'] as List?) ?? const [];
        if (questions.isEmpty) {
          return const EmptyState(
            icon: LucideIcons.listChecks,
            title: 'Belum Ada Soal',
            description: 'Gunakan tab Editor JSON untuk memeriksa struktur soal.',
          );
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: List.generate(questions.length, (i) {
            final q = questions[i] is Map ? Map<String, dynamic>.from(questions[i] as Map) : {};
            final opts = (q['options'] as List?) ?? const [];
            final page = _pageLabel(q['source_reference']);
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        SubjectBadge(label: 'Soal ${i + 1}'),
                        SubjectBadge(
                          label: (q['type'] ?? 'multiple_choice').toString(),
                          color: AppColors.secondary,
                        ),
                        if (page.isNotEmpty) SubjectBadge(label: page, color: AppColors.info),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text((q['question'] ?? '').toString(),
                        style: Theme.of(context).textTheme.titleMedium),
                    if (opts.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      ...opts.map((o) => Padding(
                            padding: const EdgeInsets.only(bottom: 3),
                            child: Text('• $o', style: Theme.of(context).textTheme.bodyMedium),
                          )),
                    ],
                    const SizedBox(height: 8),
                    Text(
                      'Kunci Jawaban: ${(q['correct_answer'] ?? '-').toString()}',
                      style: Theme.of(context)
                          .textTheme
                          .bodyMedium
                          ?.copyWith(color: AppColors.success, fontWeight: FontWeight.w600),
                    ),
                    if (q['explanation'] != null && q['explanation'].toString().isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text('Pembahasan: ${q['explanation']}',
                          style: Theme.of(context).textTheme.bodyMedium),
                    ],
                  ],
                ),
              ),
            );
          }),
        );

      case 'FLASHCARDS':
        final cards = (payload['cards'] as List?) ?? const [];
        return Column(
          children: List.generate(cards.length, (i) {
            final c = cards[i] is Map ? Map<String, dynamic>.from(cards[i] as Map) : {};
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SubjectBadge(label: 'Kartu ${i + 1}'),
                    const SizedBox(height: 8),
                    Text('Pertanyaan: ${c['front'] ?? '-'}',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 6),
                    Text('Jawaban: ${c['back'] ?? '-'}',
                        style: Theme.of(context)
                            .textTheme
                            .bodyMedium
                            ?.copyWith(color: AppColors.secondary)),
                  ],
                ),
              ),
            );
          }),
        );

      case 'PRESENTATION':
        final slides = (payload['slides'] as List?) ?? const [];
        return Column(
          children: slides.whereType<Map>().map((s) {
            final bullets = (s['content'] as List?) ?? const [];
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SubjectBadge(label: 'Slide ${s['slide_number'] ?? ''}'),
                    const SizedBox(height: 6),
                    Text((s['title'] ?? '').toString(),
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 6),
                    ...bullets.map((b) => Text('- $b', style: Theme.of(context).textTheme.bodyMedium)),
                    if (s['speaker_notes'] != null && s['speaker_notes'].toString().isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text('Catatan: ${s['speaker_notes']}',
                          style: Theme.of(context).textTheme.bodySmall),
                    ],
                  ],
                ),
              ),
            );
          }).toList(),
        );

      case 'MIND_MAP':
        final root = payload['root'] is Map ? Map<String, dynamic>.from(payload['root'] as Map) : null;
        if (root == null) return const Text('Peta konsep kosong.');
        return _PreviewMindMapNode(node: root, depth: 0);

      case 'WORKSHEET':
        final activities = (payload['activities'] as List?) ?? const [];
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (payload['instructions'] != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Text(payload['instructions'].toString(),
                    style: Theme.of(context).textTheme.bodyLarge),
              ),
            ...activities.whereType<Map>().map((a) => Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SubjectBadge(label: '${a['max_points'] ?? 20} poin'),
                        const SizedBox(height: 6),
                        Text((a['prompt'] ?? '').toString(),
                            style: Theme.of(context).textTheme.titleMedium),
                        if (a['sample_answer'] != null) ...[
                          const SizedBox(height: 6),
                          Text('Contoh Jawaban: ${a['sample_answer']}',
                              style: Theme.of(context)
                                  .textTheme
                                  .bodyMedium
                                  ?.copyWith(color: AppColors.success)),
                        ],
                      ],
                    ),
                  ),
                )),
          ],
        );

      case 'GAME':
        final items = (payload['items'] as List?) ?? (payload['entries'] as List?) ?? const [];
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  children: [
                    SubjectBadge(
                      label: (payload['game_type'] ?? 'GAME').toString().toUpperCase(),
                      color: AppColors.secondary,
                    ),
                    SubjectBadge(label: '${items.length} item soal'),
                    SubjectBadge(label: 'Maks ${payload['max_possible_score'] ?? 100} pts'),
                  ],
                ),
                const SizedBox(height: 10),
                Text((payload['instructions'] ?? '').toString(),
                    style: Theme.of(context).textTheme.bodyMedium),
                const SizedBox(height: 10),
                ...items.take(10).whereType<Map>().map((it) {
                  final summaryText = it['left'] != null
                      ? '${it['left']} -> ${it['right']}'
                      : (it['question'] ?? it['statement'] ?? it['clue'] ?? it['card_a'] ?? it.toString())
                          .toString();
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Text('• $summaryText', style: Theme.of(context).textTheme.bodyMedium),
                  );
                }),
              ],
            ),
          ),
        );

      default:
        // SUMMARY
        final shortSummary = (payload['short_summary'] ?? '').toString();
        final points = (payload['key_points'] as List?) ?? const [];
        final sections = (payload['detailed_summary'] as List?) ?? const [];
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (shortSummary.isNotEmpty)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Ringkasan Singkat', style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 6),
                      Text(shortSummary, style: Theme.of(context).textTheme.bodyLarge),
                    ],
                  ),
                ),
              ),
            if (points.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text('Poin Penting', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 6),
              ...points.whereType<Map>().map((p) => ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(LucideIcons.check, size: 16, color: AppColors.secondary),
                    title: Text((p['point'] ?? '').toString()),
                    trailing: _pageLabel(p['source_reference']).isNotEmpty
                        ? SubjectBadge(label: _pageLabel(p['source_reference']))
                        : null,
                  )),
            ],
            if (sections.isNotEmpty) ...[
              const SizedBox(height: 10),
              ...sections.whereType<Map>().map((s) => Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text((s['section_title'] ?? '').toString(),
                              style: Theme.of(context).textTheme.titleMedium),
                          const SizedBox(height: 4),
                          Text((s['body'] ?? '').toString(),
                              style: Theme.of(context).textTheme.bodyMedium),
                        ],
                      ),
                    ),
                  )),
            ],
          ],
        );
    }
  }
}

class _PreviewMindMapNode extends StatelessWidget {
  const _PreviewMindMapNode({required this.node, required this.depth});

  final Map<String, dynamic> node;
  final int depth;

  @override
  Widget build(BuildContext context) {
    final children = (node['children'] as List?) ?? const [];
    return Padding(
      padding: EdgeInsets.only(left: depth * 14.0, bottom: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Card(
            child: ListTile(
              dense: true,
              leading: Icon(
                depth == 0 ? LucideIcons.gitFork : LucideIcons.cornerDownRight,
                size: 16,
                color: depth == 0 ? AppColors.primary : AppColors.secondary,
              ),
              title: Text((node['label'] ?? '').toString(),
                  style: Theme.of(context).textTheme.titleMedium),
              subtitle: node['summary'] != null
                  ? Text(node['summary'].toString())
                  : (node['relationship'] != null ? Text('Relasi: ${node['relationship']}') : null),
            ),
          ),
          ...children
              .whereType<Map>()
              .map((c) => _PreviewMindMapNode(node: Map<String, dynamic>.from(c), depth: depth + 1)),
        ],
      ),
    );
  }
}
