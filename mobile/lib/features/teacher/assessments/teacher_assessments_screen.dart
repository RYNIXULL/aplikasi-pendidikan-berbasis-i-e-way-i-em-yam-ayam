import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/errors/app_failure.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/app_buttons.dart';
import '../../../core/widgets/app_cards.dart';
import '../../../core/widgets/app_inputs.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/app_toast.dart';
import '../../../shared/providers/app_providers.dart';
import '../classrooms/teacher_classrooms_screen.dart';
import '../dashboard/teacher_dashboard_screen.dart';

class TeacherAssessmentsScreen extends ConsumerStatefulWidget {
  const TeacherAssessmentsScreen({super.key});

  @override
  ConsumerState<TeacherAssessmentsScreen> createState() => _TeacherAssessmentsScreenState();
}

class _TeacherAssessmentsScreenState extends ConsumerState<TeacherAssessmentsScreen> {
  String? _selectedClassroomId;
  bool _loadingAssessments = false;
  bool _creating = false;
  String? _error;
  List<Map<String, dynamic>> _assessments = const [];

  Future<void> _fetchForClassroom(String classroomId) async {
    setState(() {
      _selectedClassroomId = classroomId;
      _loadingAssessments = true;
      _error = null;
    });
    try {
      final res = await ref
          .read(apiClientProvider)
          .dio
          .get<Map<String, dynamic>>('${ApiPaths.classrooms}/$classroomId/assessments');
      final raw = (res.data?['data'] as List?) ?? const [];
      _assessments = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } on DioException catch (e) {
      _error = AppFailure.fromDioError(e).message;
    } finally {
      if (mounted) setState(() => _loadingAssessments = false);
    }
  }

  Future<void> _publishAssessment(String id) async {
    try {
      await ref.read(apiClientProvider).dio.post<void>('${ApiPaths.assessments}/$id/publish');
      if (_selectedClassroomId != null) await _fetchForClassroom(_selectedClassroomId!);
      if (!mounted) return;
      AppToast.show(context, message: 'Evaluasi dipublikasikan ke kelas.', variant: ToastVariant.success);
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  Future<void> _openAttempts(Map<String, dynamic> a) async {
    await Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute<void>(
        builder: (_) => TeacherAssessmentAttemptsScreen(
          assessmentId: a['id'].toString(),
          title: (a['title'] ?? 'Evaluasi').toString(),
          initialStatus: (a['status'] ?? 'PUBLISHED').toString(),
        ),
      ),
    );
    if (_selectedClassroomId != null) await _fetchForClassroom(_selectedClassroomId!);
  }

  Future<void> _showCreateFromAiQuizSheet() async {
    if (_selectedClassroomId == null) {
      AppToast.show(context, message: 'Pilih kelas terlebih dahulu.', variant: ToastVariant.warning);
      return;
    }

    List<Map<String, dynamic>> approvedQuizzes;
    try {
      final res = await ref.read(apiClientProvider).dio.get<Map<String, dynamic>>(ApiPaths.contents);
      final raw = (res.data?['data'] as List?) ?? const [];
      approvedQuizzes = raw
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .where((c) =>
              c['contentType'] == 'QUIZ' &&
              (c['status'] == 'APPROVED' || c['status'] == 'PUBLISHED'))
          .toList();
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
      return;
    }

    if (!mounted) return;
    if (approvedQuizzes.isEmpty) {
      AppToast.show(
        context,
        message: 'Belum ada kuis AI berstatus APPROVED. Buat di tab AI Gen lalu setujui di Editor.',
        variant: ToastVariant.warning,
      );
      return;
    }

    String selectedContentId = approvedQuizzes.first['id'].toString();
    String assessmentType = 'SELF_QUIZ';
    int maxAttempts = 1;
    bool publishNow = true;
    final titleCtrl = TextEditingController(text: (approvedQuizzes.first['title'] ?? '').toString());
    final durationMinCtrl = TextEditingController(text: '15');
    final passingCtrl = TextEditingController(text: '70');

    final ok = await showModalBottomSheet<bool>(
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
              Text('Buat Evaluasi dari Kuis AI', style: Theme.of(ctx).textTheme.titleLarge),
              const SizedBox(height: 14),
              DropdownButtonFormField<String>(
                isExpanded: true,
                value: selectedContentId,
                decoration: const InputDecoration(
                  labelText: 'Sumber Kuis AI (APPROVED)',
                  prefixIcon: Icon(LucideIcons.listChecks, size: 18),
                ),
                items: approvedQuizzes
                    .map((q) => DropdownMenuItem(
                          value: q['id'].toString(),
                          child: Text((q['title'] ?? '').toString(), overflow: TextOverflow.ellipsis),
                        ))
                    .toList(),
                onChanged: (v) {
                  if (v == null) return;
                  final found = approvedQuizzes.firstWhere((q) => q['id'].toString() == v);
                  setSheetState(() {
                    selectedContentId = v;
                    titleCtrl.text = (found['title'] ?? '').toString();
                  });
                },
              ),
              const SizedBox(height: 12),
              InputField(
                controller: titleCtrl,
                label: 'Judul Evaluasi',
                prefixIcon: LucideIcons.type,
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                isExpanded: true,
                value: assessmentType,
                decoration: const InputDecoration(labelText: 'Jenis Evaluasi'),
                items: const [
                  DropdownMenuItem(value: 'SELF_QUIZ', child: Text('Kuis Mandiri')),
                  DropdownMenuItem(value: 'SCHEDULED_EXAM', child: Text('Ujian')),
                  DropdownMenuItem(value: 'ASSIGNMENT', child: Text('Tugas')),
                ],
                onChanged: (v) {
                  if (v != null) {
                    setSheetState(() {
                      assessmentType = v;
                      if (v == 'SCHEDULED_EXAM') maxAttempts = 1;
                    });
                  }
                },
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<int>(
                isExpanded: true,
                value: assessmentType == 'SCHEDULED_EXAM' ? 1 : maxAttempts,
                decoration: InputDecoration(
                  labelText: assessmentType == 'SCHEDULED_EXAM'
                      ? 'Batas Percobaan (Terkunci 1x untuk Ujian)'
                      : 'Batas Percobaan Siswa',
                ),
                items: const [
                  DropdownMenuItem(value: 1, child: Text('1 kali percobaan (Disarankan)')),
                  DropdownMenuItem(value: 2, child: Text('2 kali percobaan')),
                  DropdownMenuItem(value: 3, child: Text('3 kali percobaan')),
                ],
                onChanged: assessmentType == 'SCHEDULED_EXAM'
                    ? null
                    : (v) {
                        if (v != null) setSheetState(() => maxAttempts = v);
                      },
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: InputField(
                      controller: durationMinCtrl,
                      label: 'Durasi (Menit)',
                      prefixIcon: LucideIcons.clock,
                      keyboardType: TextInputType.number,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: InputField(
                      controller: passingCtrl,
                      label: 'KKM (%)',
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
                value: publishNow,
                onChanged: (v) => setSheetState(() => publishNow = v),
              ),
              const SizedBox(height: 12),
              PrimaryButton(
                label: publishNow ? 'Buat & Terbitkan ke Kelas' : 'Simpan sebagai Draf',
                icon: LucideIcons.send,
                onPressed: () => Navigator.of(ctx).pop(true),
              ),
            ],
          ),
        ),
      ),
    );

    if (ok != true) return;

    final minutes = int.tryParse(durationMinCtrl.text.trim());
    final passing = double.tryParse(passingCtrl.text.trim()) ?? 70;

    setState(() => _creating = true);
    try {
      final api = ref.read(apiClientProvider).dio;
      final res = await api.post<Map<String, dynamic>>(
        '${ApiPaths.classrooms}/$_selectedClassroomId/assessments',
        data: {
          'sourceContentId': selectedContentId,
          'title': titleCtrl.text.trim(),
          'assessmentType': assessmentType,
          if (minutes != null && minutes > 0) 'timeLimitSeconds': minutes * 60,
          'maxAttempts': assessmentType == 'SCHEDULED_EXAM' ? 1 : maxAttempts,
          'passingScore': passing.clamp(0, 100),
          'showExplanations': true,
        },
      );
      final id = (res.data?['data'] as Map<String, dynamic>?)?['id']?.toString();
      if (publishNow && id != null && id.isNotEmpty) {
        await api.post<void>('${ApiPaths.assessments}/$id/publish');
      }
      await _fetchForClassroom(_selectedClassroomId!);
      if (!mounted) return;
      AppToast.show(
        context,
        message: publishNow
            ? 'Evaluasi berhasil dibuat & diterbitkan ke siswa.'
            : 'Draf evaluasi berhasil ditambahkan.',
        variant: ToastVariant.success,
      );
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final asyncClasses = ref.watch(classroomsListProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Evaluasi & Ujian'),
        actions: [
          IconButton(
            onPressed: _creating ? null : _showCreateFromAiQuizSheet,
            icon: const Icon(LucideIcons.plus),
            tooltip: 'Buat Evaluasi dari Kuis AI',
          ),
        ],
      ),
      body: asyncClasses.when(
        loading: () => const LoadingState(message: 'Memuat kelas...'),
        error: (err, _) => ErrorState(
          message: err is AppFailure ? err.message : err.toString(),
          onRetry: () => ref.invalidate(classroomsListProvider),
        ),
        data: (classes) {
          if (classes.isEmpty) {
            return const EmptyState(
              icon: LucideIcons.clipboardList,
              title: 'Belum Ada Kelas',
              description: 'Buat kelas terlebih dahulu sebelum mengelola kuis dan ujian.',
            );
          }

          if (_selectedClassroomId == null) {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted && _selectedClassroomId == null) {
                _fetchForClassroom(classes.first.id);
              }
            });
          }

          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                child: DropdownButtonFormField<String>(
                  isExpanded: true,
                  value: classes.any((c) => c.id == _selectedClassroomId)
                      ? _selectedClassroomId
                      : classes.first.id,
                  decoration: const InputDecoration(
                    labelText: 'Pilih Kelas',
                    prefixIcon: Icon(LucideIcons.school, size: 18),
                  ),
                  items: classes
                      .map((c) => DropdownMenuItem(
                            value: c.id,
                            child: Text(c.name, overflow: TextOverflow.ellipsis),
                          ))
                      .toList(),
                  onChanged: (id) {
                    if (id != null) _fetchForClassroom(id);
                  },
                ),
              ),
              if (_creating) const LinearProgressIndicator(),
              Expanded(
                child: _loadingAssessments
                    ? const LoadingState(message: 'Memuat evaluasi...')
                    : _error != null
                        ? ErrorState(
                            message: _error!,
                            onRetry: () {
                              if (_selectedClassroomId != null) {
                                _fetchForClassroom(_selectedClassroomId!);
                              }
                            },
                          )
                        : _assessments.isEmpty
                            ? EmptyState(
                                icon: LucideIcons.fileCheck2,
                                title: 'Belum Ada Evaluasi',
                                description:
                                    'Buat kuis melalui AI Generator, setujui, lalu bagikan sebagai evaluasi kelas.',
                                actionLabel: 'Buat dari Kuis AI',
                                onAction: _showCreateFromAiQuizSheet,
                              )
                            : RefreshIndicator(
                                onRefresh: () async {
                                  if (_selectedClassroomId != null) {
                                    await _fetchForClassroom(_selectedClassroomId!);
                                  }
                                },
                                child: ListView.builder(
                                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                                  itemCount: _assessments.length,
                                  itemBuilder: (_, idx) {
                                    final a = _assessments[idx];
                                    final status = (a['status'] ?? 'DRAFT').toString();
                                    final counts = (a['_count'] as Map<String, dynamic>?) ?? {};
                                    return ContentCard(
                                      title: (a['title'] ?? '').toString(),
                                      contentTypeLabel:
                                          (a['assessmentType'] ?? 'SELF_QUIZ').toString(),
                                      statusLabel: status,
                                      statusColor: status == 'PUBLISHED'
                                          ? AppColors.success
                                          : (status == 'CLOSED'
                                              ? AppColors.error
                                              : AppColors.warning),
                                      subtitle:
                                          '${counts['questions'] ?? 0} soal - ${counts['attempts'] ?? 0} pengerjaan (ketuk untuk melihat nilai)',
                                      onTap: () => _openAttempts(a),
                                      trailing: status == 'DRAFT'
                                          ? TextButton(
                                              onPressed: () =>
                                                  _publishAssessment(a['id'].toString()),
                                              child: const Text('Terbitkan'),
                                            )
                                          : null,
                                    );
                                  },
                                ),
                              ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class TeacherAssessmentAttemptsScreen extends ConsumerStatefulWidget {
  const TeacherAssessmentAttemptsScreen({
    super.key,
    required this.assessmentId,
    required this.title,
    required this.initialStatus,
  });

  final String assessmentId;
  final String title;
  final String initialStatus;

  @override
  ConsumerState<TeacherAssessmentAttemptsScreen> createState() =>
      _TeacherAssessmentAttemptsScreenState();
}

class _TeacherAssessmentAttemptsScreenState extends ConsumerState<TeacherAssessmentAttemptsScreen> {
  late String _status;
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _attempts = const [];

  @override
  void initState() {
    super.initState();
    _status = widget.initialStatus;
    _load();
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
          .get<Map<String, dynamic>>('${ApiPaths.assessments}/${widget.assessmentId}/attempts');
      final raw = (res.data?['data'] as List?) ?? const [];
      _attempts = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } on DioException catch (e) {
      _error = AppFailure.fromDioError(e).message;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _closeAssessment() async {
    final ok = await ConfirmationDialog.show(
      context,
      title: 'Tutup Evaluasi',
      message: 'Siswa tidak dapat lagi memulai pengerjaan baru pada "${widget.title}".',
      confirmLabel: 'Tutup Evaluasi',
      isDestructive: true,
    );
    if (!ok) return;

    try {
      await ref
          .read(apiClientProvider)
          .dio
          .post<void>('${ApiPaths.assessments}/${widget.assessmentId}/close');
      if (!mounted) return;
      setState(() => _status = 'CLOSED');
      AppToast.show(context, message: 'Evaluasi ditutup.', variant: ToastVariant.info);
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
        actions: [
          if (_status == 'PUBLISHED')
            TextButton(
              onPressed: _closeAssessment,
              child: const Text('Tutup Ujian'),
            ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          onRefresh: _load,
          child: _loading
              ? const LoadingState(message: 'Memuat pengerjaan siswa...')
              : _error != null
                  ? ErrorState(message: _error!, onRetry: _load)
                  : _attempts.isEmpty
                      ? const EmptyState(
                          icon: LucideIcons.clipboardCheck,
                          title: 'Belum Ada Pengerjaan Siswa',
                          description: 'Hasil pengerjaan siswa akan muncul di sini secara otomatis.',
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                          itemCount: _attempts.length,
                          itemBuilder: (_, i) {
                            final att = _attempts[i];
                            final student = (att['student'] as Map<String, dynamic>?) ?? {};
                            final profile = (student['profile'] as Map<String, dynamic>?) ?? {};
                            final name =
                                (profile['fullName'] ?? student['email'] ?? 'Siswa').toString();
                            final status = (att['status'] ?? 'SUBMITTED').toString();
                            final pct = double.tryParse('${att['percentage'] ?? 0}') ?? 0.0;
                            final color = status == 'GRADED'
                                ? AppColors.success
                                : (status == 'SUBMITTED' ? AppColors.warning : AppColors.info);

                            return Card(
                              margin: const EdgeInsets.only(bottom: 10),
                              child: ListTile(
                                title: Text(name),
                                subtitle: Text(
                                  'Percobaan #${att['attemptNumber'] ?? 1} • Nilai: ${pct.toStringAsFixed(1)}%',
                                ),
                                trailing: SubjectBadge(
                                  label: status == 'SUBMITTED' ? 'PERLU NILAI' : status,
                                  color: color,
                                ),
                                onTap: status == 'IN_PROGRESS'
                                    ? null
                                    : () async {
                                        await Navigator.of(context).push(
                                          MaterialPageRoute<void>(
                                            builder: (_) => TeacherManualGradingScreen(
                                              attemptId: att['id'].toString(),
                                              studentName: name,
                                            ),
                                          ),
                                        );
                                        await _load();
                                      },
                              ),
                            );
                          },
                        ),
        ),
      ),
    );
  }
}

class TeacherManualGradingScreen extends ConsumerStatefulWidget {
  const TeacherManualGradingScreen({
    super.key,
    required this.attemptId,
    required this.studentName,
  });

  final String attemptId;
  final String studentName;

  @override
  ConsumerState<TeacherManualGradingScreen> createState() => _TeacherManualGradingScreenState();
}

class _TeacherManualGradingScreenState extends ConsumerState<TeacherManualGradingScreen> {
  final Map<String, TextEditingController> _scoreCtrls = {};
  final Map<String, TextEditingController> _feedbackCtrls = {};
  bool _loading = true;
  bool _saving = false;
  String? _error;
  Map<String, dynamic>? _attempt;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in _scoreCtrls.values) {
      c.dispose();
    }
    for (final c in _feedbackCtrls.values) {
      c.dispose();
    }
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
          .get<Map<String, dynamic>>('${ApiPaths.attempts}/${widget.attemptId}');
      final data = (res.data?['data'] as Map<String, dynamic>?) ?? {};
      _attempt = data;
      final answers = (data['answers'] as List?) ?? const [];
      for (final raw in answers.whereType<Map>()) {
        final a = Map<String, dynamic>.from(raw);
        final qId = a['questionId'].toString();
        _scoreCtrls.putIfAbsent(
          qId,
          () => TextEditingController(text: '${a['awardedPoints'] ?? 0}'),
        );
        _feedbackCtrls.putIfAbsent(
          qId,
          () => TextEditingController(text: (a['teacherFeedback'] ?? '').toString()),
        );
      }
    } on DioException catch (e) {
      _error = AppFailure.fromDioError(e).message;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _saveManualGrades() async {
    final answers = (_attempt?['answers'] as List?) ?? const [];
    final grades = <Map<String, dynamic>>[];

    for (final raw in answers.whereType<Map>()) {
      final a = Map<String, dynamic>.from(raw);
      final q = (a['question'] as Map<String, dynamic>?) ?? {};
      final qType = (q['questionType'] ?? '').toString();
      final isSubjective = qType == 'ESSAY' || qType == 'SHORT_ANSWER' || a['requiresManualGrading'] == true;
      if (!isSubjective) continue;

      final qId = a['questionId'].toString();
      final maxPts = double.tryParse('${q['points'] ?? 10}') ?? 10;
      final val = (double.tryParse(_scoreCtrls[qId]?.text.trim() ?? '') ?? 0).clamp(0, maxPts);
      final fb = _feedbackCtrls[qId]?.text.trim() ?? '';

      grades.add({
        'questionId': qId,
        'awardedPoints': val,
        'isCorrect': val >= (maxPts * 0.6),
        if (fb.isNotEmpty) 'teacherFeedback': fb,
      });
    }

    if (grades.isEmpty) {
      AppToast.show(context,
          message: 'Seluruh soal pilihan ganda sudah dinilai otomatis.', variant: ToastVariant.info);
      return;
    }

    setState(() => _saving = true);
    try {
      await ref.read(apiClientProvider).dio.post<Map<String, dynamic>>(
        '${ApiPaths.attempts}/${widget.attemptId}/grade',
        data: {'grades': grades},
      );
      ref.invalidate(teacherDashboardProvider);
      await _load();
      if (!mounted) return;
      AppToast.show(context, message: 'Penilaian manual berhasil disimpan.', variant: ToastVariant.success);
    } on DioException catch (e) {
      if (!mounted) return;
      AppToast.show(context, message: AppFailure.fromDioError(e).message, variant: ToastVariant.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final answers = (_attempt?['answers'] as List?) ?? const [];
    final pct = double.tryParse('${_attempt?['percentage'] ?? 0}') ?? 0.0;
    final hasSubjective = answers.whereType<Map>().any((raw) {
      final q = (raw['question'] as Map?) ?? {};
      final t = (q['questionType'] ?? '').toString();
      return t == 'ESSAY' || t == 'SHORT_ANSWER' || raw['requiresManualGrading'] == true;
    });

    return Scaffold(
      appBar: AppBar(title: Text('Jawaban: ${widget.studentName}')),
      body: SafeArea(
        top: false,
        child: _loading
            ? const LoadingState(message: 'Memuat lembar jawaban...')
            : _error != null
                ? ErrorState(message: _error!, onRetry: _load)
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                    children: [
                      Card(
                        child: ListTile(
                          leading: const Icon(LucideIcons.award, color: AppColors.primary),
                          title: Text('Total Nilai: ${pct.toStringAsFixed(1)}%'),
                          subtitle: Text('Status: ${_attempt?['status'] ?? '-'}'),
                        ),
                      ),
                      const SizedBox(height: 14),
                      ...answers.whereType<Map>().map((raw) {
                        final a = Map<String, dynamic>.from(raw);
                        final q = (a['question'] as Map<String, dynamic>?) ?? {};
                        final qId = a['questionId'].toString();
                        final qType = (q['questionType'] ?? '').toString();
                        final maxPts = double.tryParse('${q['points'] ?? 10}') ?? 10;
                        final isSubjective = qType == 'ESSAY' ||
                            qType == 'SHORT_ANSWER' ||
                            a['requiresManualGrading'] == true;

                        return Card(
                          margin: const EdgeInsets.only(bottom: 12),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Wrap(
                                  spacing: 6,
                                  children: [
                                    SubjectBadge(label: 'Soal #${q['questionOrder'] ?? ''}'),
                                    SubjectBadge(label: qType, color: AppColors.secondary),
                                    SubjectBadge(
                                      label: '${a['awardedPoints'] ?? 0}/${maxPts.toStringAsFixed(0)} pts',
                                      color: a['requiresManualGrading'] == true
                                          ? AppColors.warning
                                          : (a['isCorrect'] == true
                                              ? AppColors.success
                                              : AppColors.error),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Text((q['prompt'] ?? '').toString(),
                                    style: Theme.of(context).textTheme.titleMedium),
                                const SizedBox(height: 8),
                                Text(
                                  'Jawaban Siswa: ${(a['studentAnswer'] ?? '(Kosong)').toString()}',
                                  style: Theme.of(context).textTheme.bodyLarge,
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'Kunci / Referensi: ${(q['correctAnswer'] ?? '-').toString()}',
                                  style: Theme.of(context)
                                      .textTheme
                                      .bodyMedium
                                      ?.copyWith(color: AppColors.success),
                                ),
                                if (isSubjective) ...[
                                  const SizedBox(height: 12),
                                  InputField(
                                    controller: _scoreCtrls.putIfAbsent(
                                      qId,
                                      () => TextEditingController(text: '${a['awardedPoints'] ?? 0}'),
                                    ),
                                    label: 'Nilai Diberikan (Maks ${maxPts.toStringAsFixed(0)})',
                                    keyboardType: TextInputType.number,
                                    prefixIcon: LucideIcons.award,
                                  ),
                                  const SizedBox(height: 8),
                                  InputField(
                                    controller: _feedbackCtrls.putIfAbsent(
                                      qId,
                                      () => TextEditingController(
                                        text: (a['teacherFeedback'] ?? '').toString(),
                                      ),
                                    ),
                                    label: 'Catatan Pengajar (Opsional)',
                                    prefixIcon: LucideIcons.messageSquare,
                                  ),
                                ],
                              ],
                            ),
                          ),
                        );
                      }),
                      if (hasSubjective) ...[
                        const SizedBox(height: 8),
                        PrimaryButton(
                          label: 'Simpan Penilaian Manual',
                          icon: LucideIcons.checkCheck,
                          isLoading: _saving,
                          onPressed: _saving ? null : _saveManualGrades,
                        ),
                      ],
                    ],
                  ),
      ),
    );
  }
}
