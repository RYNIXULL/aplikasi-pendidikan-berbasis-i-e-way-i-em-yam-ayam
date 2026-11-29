import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:edu_ai_mobile/core/network/api_client.dart';
import 'package:edu_ai_mobile/core/router/app_router.dart';
import 'package:edu_ai_mobile/core/storage/token_storage.dart';
import 'package:edu_ai_mobile/core/theme/app_theme.dart';
import 'package:edu_ai_mobile/core/widgets/app_bottom_navigation.dart';
import 'package:edu_ai_mobile/core/widgets/app_buttons.dart';
import 'package:edu_ai_mobile/core/widgets/app_cards.dart';
import 'package:edu_ai_mobile/core/widgets/app_states.dart';
import 'package:edu_ai_mobile/core/widgets/app_toast.dart';
import 'package:edu_ai_mobile/features/authentication/login_screen.dart';
import 'package:edu_ai_mobile/features/profile/profile_screen.dart';
import 'package:edu_ai_mobile/features/student/assessments/student_assessments_screen.dart';
import 'package:edu_ai_mobile/features/student/dashboard/student_dashboard_screen.dart';
import 'package:edu_ai_mobile/features/student/educational_games/game_engine_screen.dart';
import 'package:edu_ai_mobile/features/teacher/ai_generator/teacher_ai_generator_screen.dart';
import 'package:edu_ai_mobile/features/teacher/content_editor/content_result_viewer_screen.dart';
import 'package:edu_ai_mobile/features/teacher/dashboard/teacher_dashboard_screen.dart';
import 'package:edu_ai_mobile/features/teacher/documents/teacher_documents_screen.dart';
import 'package:edu_ai_mobile/shared/models/models.dart';
import 'package:edu_ai_mobile/shared/providers/app_providers.dart';

void main() {
  group('Unit Tests — Models & Token Storage', () {
    test('UserModel parses nested profile and roles accurately', () {
      final teacher = UserModel.fromJson({
        'id': 'u-1',
        'email': 'budi@example.com',
        'role': 'TEACHER',
        'profile': {
          'fullName': 'Budi Santoso',
          'subjectSpecialty': 'Biologi',
        },
      });
      expect(teacher.role, UserRole.teacher);
      expect(teacher.fullName, 'Budi Santoso');
      expect(teacher.subjectSpecialty, 'Biologi');
    });

    test('InMemoryTokenStorage saves, reads, and clears tokens and persists server URL', () async {
      final storage = InMemoryTokenStorage();
      await storage.saveTokens(accessToken: 'acc-1', refreshToken: 'ref-1');
      await storage.saveApiBaseUrl('http://10.203.180.126:3000/api/v1');
      await storage.saveCachedUserJson('{"id":"u-1"}');
      expect(await storage.readAccessToken(), 'acc-1');
      expect(await storage.readRefreshToken(), 'ref-1');
      expect(await storage.readApiBaseUrl(), 'http://10.203.180.126:3000/api/v1');
      expect(await storage.readCachedUserJson(), '{"id":"u-1"}');
      await storage.clearTokens();
      expect(await storage.readAccessToken(), isNull);
      expect(await storage.readCachedUserJson(), isNull);
      // Persisted custom Server URL must remain intact even after logout
      expect(await storage.readApiBaseUrl(), 'http://10.203.180.126:3000/api/v1');
    });

    test('GameConfigModel parses declarative config JSON', () {
      final cfg = GameConfigModel.fromJson({
        'game_type': 'true_false',
        'title': 'Benar atau Salah',
        'instructions': 'Pilih jawaban tepat.',
        'max_possible_score': 100,
        'settings': {'time_limit_seconds': 60},
        'items': [
          {'id': 'tf1', 'statement': 'Lambung menghasilkan pepsin.', 'is_true': true, 'points': 100},
        ],
      }, materialId: 'mat-1');
      expect(cfg.gameType, 'true_false');
      expect(cfg.maxPossibleScore, 100);
      expect(cfg.items.length, 1);
    });
  });

  group('Widget Tests — Design System & Custom Toast', () {
    testWidgets('renders DocumentCard, PrimaryButton, EmptyState, and AppToast', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: Builder(
              builder: (context) => ListView(
                children: [
                  const DocumentCard(
                    title: 'Modul Biologi Kelas XI',
                    subject: 'Biologi',
                    format: 'PDF',
                    status: 'READY',
                    progress: 100,
                    pageCount: 24,
                  ),
                  PrimaryButton(
                    label: 'Tampilkan Notifikasi',
                    icon: LucideIcons.bell,
                    onPressed: () {
                      AppToast.show(
                        context,
                        message: 'Konten berhasil disimpan.',
                        variant: ToastVariant.success,
                      );
                    },
                  ),
                  const EmptyState(
                    icon: LucideIcons.folderOpen,
                    title: 'Kosong',
                    description: 'Belum ada item.',
                  ),
                ],
              ),
            ),
          ),
        ),
      );

      expect(find.text('Modul Biologi Kelas XI'), findsOneWidget);
      expect(find.text('PDF - 24 halaman'), findsOneWidget);

      await tester.tap(find.text('Tampilkan Notifikasi'));
      await tester.pump();
      expect(find.text('Konten berhasil disimpan.'), findsOneWidget);

      // Wait out toast dismissal timer cleanly
      await tester.pump(const Duration(seconds: 4));
    });
  });

  group('Navigation Tests — Role-Based Routing', () {
    testWidgets('authenticated TEACHER enters TeacherShell with 6 teacher destinations',
        (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
          teacherDashboardProvider.overrideWith(
            (ref) async => {
              'metrics': {
                'documentCount': 3,
                'pendingDraftCount': 1,
                'classroomCount': 2,
                'pendingGradingCount': 4,
              },
              'recentDocuments': const [],
              'recentContents': const [],
            },
          ),
        ],
      );
      addTearDown(container.dispose);

      container.read(authControllerProvider.notifier).setAuthenticatedUserForTest(
            const UserModel(
              id: 't-1',
              email: 'budi@example.com',
              role: UserRole.teacher,
              fullName: 'Budi Santoso',
            ),
          );

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: Consumer(
            builder: (context, ref, _) {
              final router = ref.watch(appRouterProvider);
              return MaterialApp.router(
                theme: AppTheme.light(),
                routerConfig: router,
              );
            },
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(AppBottomNavigation), findsOneWidget);
      expect(find.text('AI Gen'), findsOneWidget);
      expect(find.text('Evaluasi'), findsOneWidget);
      expect(find.text('Dokumen Materi'), findsOneWidget);
    });

    testWidgets('authenticated STUDENT enters StudentShell with 6 student destinations',
        (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
          studentDashboardProvider.overrideWith(
            (ref) async => {
              'summary': {
                'classroomCount': 2,
                'completedMaterials': 5,
                'averageScore': 88.5,
              },
              'latestMaterials': const [],
              'upcomingAssessments': const [],
            },
          ),
        ],
      );
      addTearDown(container.dispose);

      container.read(authControllerProvider.notifier).setAuthenticatedUserForTest(
            const UserModel(
              id: 's-1',
              email: 'siti@example.com',
              role: UserRole.student,
              fullName: 'Siti Rahmawati',
            ),
          );

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: Consumer(
            builder: (context, ref, _) {
              final router = ref.watch(appRouterProvider);
              return MaterialApp.router(
                theme: AppTheme.light(),
                routerConfig: router,
              );
            },
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(AppBottomNavigation), findsOneWidget);
      expect(find.text('Belajar'), findsOneWidget);
      expect(find.text('Progres'), findsOneWidget);
      expect(find.text('88.5%'), findsOneWidget);
    });

    testWidgets('unauthenticated user stays on /login when auth state transitions to loading',
        (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
        ],
      );
      addTearDown(container.dispose);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: Consumer(
            builder: (context, ref, _) {
              final router = ref.watch(appRouterProvider);
              return MaterialApp.router(
                theme: AppTheme.light(),
                routerConfig: router,
              );
            },
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Navigate from onboarding to login
      container.read(appRouterProvider).go('/login');
      await tester.pumpAndSettle();
      expect(find.text('Masuk ke EduForge AI'), findsOneWidget);

      // Simulate AuthStatus change (e.g., login loading -> unauthenticated)
      container.read(authControllerProvider.notifier).forceSignOut();
      await tester.pumpAndSettle();

      // Must remain on /login and NEVER bounce back to /onboarding
      expect(find.text('Masuk ke EduForge AI'), findsOneWidget);
    });
  });

  group('Educational Game Engine — Native Renderers', () {
    testWidgets('TrueFalseRenderer scores correct answer and invokes completion callback',
        (tester) async {
      GamePlayResult? result;
      final config = GameConfigModel.fromJson({
        'game_type': 'true_false',
        'title': 'Benar atau Salah Biologi',
        'instructions': 'Pilih benar atau salah.',
        'max_possible_score': 100,
        'items': [
          {'id': 'tf1', 'statement': 'Lambung menghasilkan HCl.', 'is_true': true, 'points': 100},
        ],
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: TrueFalseRenderer(
              config: config,
              onComplete: (r) => result = r,
            ),
          ),
        ),
      );

      expect(find.text('Lambung menghasilkan HCl.'), findsOneWidget);
      await tester.tap(find.text('Benar'));
      await tester.pump();

      expect(result, isNotNull);
      expect(result!.score, 100);
      expect(result!.accuracyPercentage, 100.0);
    });

    testWidgets('CrosswordRenderer validates typed answers and scores accurately', (tester) async {
      GamePlayResult? result;
      final config = GameConfigModel.fromJson({
        'game_type': 'crossword',
        'title': 'TTS Biologi',
        'instructions': 'Isi kotak.',
        'max_possible_score': 100,
        'grid_size': {'rows': 6, 'cols': 8},
        'entries': [
          {
            'number': 1,
            'direction': 'across',
            'row': 1,
            'col': 0,
            'answer': 'LAMBUNG',
            'clue': 'Organ pencernaan utama',
          },
        ],
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: CrosswordRenderer(
              config: config,
              onComplete: (r) => result = r,
            ),
          ),
        ),
      );

      await tester.enterText(find.byType(TextField), 'lambung');
      await tester.tap(find.text('Periksa Jawaban TTS'));
      await tester.pump();

      expect(result, isNotNull);
      expect(result!.score, 100);
    });
  });

  group('Audit Fix Tests — Quiz Review, Profile Edit & Forgot Password', () {
    testWidgets('QuizResultReviewScreen renders score, KKM status, and explanation', (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
          attemptResultProvider('att-1').overrideWith(
            (ref) async => {
              'attemptId': 'att-1',
              'assessmentTitle': 'Kuis Pencernaan',
              'status': 'GRADED',
              'totalScore': 90,
              'maxScore': 100,
              'percentage': 90.0,
              'passed': true,
              'items': [
                {
                  'questionOrder': 1,
                  'prompt': 'Enzim pemecah protein di lambung?',
                  'studentAnswer': 'Pepsin',
                  'correctAnswer': 'Pepsin',
                  'explanation': 'Pepsin memecah protein menjadi pepton.',
                  'isCorrect': true,
                  'awardedPoints': 90,
                  'maxPoints': 100,
                  'requiresManualGrading': false,
                },
              ],
            },
          ),
        ],
      );
      addTearDown(container.dispose);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const QuizResultReviewScreen(attemptId: 'att-1'),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Kuis Pencernaan'), findsOneWidget);
      expect(find.text('90.0%'), findsOneWidget);
      expect(find.text('Lulus KKM'), findsOneWidget);
      expect(find.textContaining('Pepsin memecah protein'), findsOneWidget);
    });

    testWidgets('ProfileScreen exposes Edit Profil and Ubah Kata Sandi controls', (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
        ],
      );
      addTearDown(container.dispose);
      container.read(authControllerProvider.notifier).setAuthenticatedUserForTest(
            const UserModel(
              id: 't-1',
              email: 'budi@example.com',
              role: UserRole.teacher,
              fullName: 'Budi Santoso',
            ),
          );

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const ProfileScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byTooltip('Edit Profil'), findsOneWidget);
      expect(find.text('Ubah Kata Sandi'), findsOneWidget);
      expect(find.text('Server API'), findsOneWidget);
    });

    test('AuthController.restoreSession restores saved URL & cached session on network failure',
        () async {
      final storage = InMemoryTokenStorage();
      await storage.saveTokens(accessToken: 'acc-live', refreshToken: 'ref-live');
      await storage.saveApiBaseUrl('http://10.203.180.126:3000/api/v1');
      await storage.saveCachedUserJson(
        jsonEncode({
          'id': 't-1',
          'email': 'budi.guru@example.com',
          'role': 'TEACHER',
          'fullName': 'Budi Santoso',
        }),
      );

      final offlineDio = Dio(BaseOptions(baseUrl: 'http://10.203.180.126:3000/api/v1'));
      offlineDio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            handler.reject(
              DioException(
                requestOptions: options,
                type: DioExceptionType.connectionError,
                error: 'No route to host',
              ),
            );
          },
        ),
      );

      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(storage),
          apiClientProvider.overrideWithValue(
            ApiClient(
              tokenStorage: storage,
              dio: offlineDio,
              onSessionExpired: () {},
            ),
          ),
        ],
      );
      addTearDown(container.dispose);

      await container.read(authControllerProvider.notifier).restoreSession();

      expect(container.read(apiBaseUrlProvider), 'http://10.203.180.126:3000/api/v1');
      final authState = container.read(authControllerProvider);
      expect(authState.isAuthenticated, isTrue);
      expect(authState.user?.fullName, 'Budi Santoso');
      expect(await storage.readAccessToken(), 'acc-live');
    });

    testWidgets('LoginScreen exposes Lupa Kata Sandi trigger', (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
        ],
      );
      addTearDown(container.dispose);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const LoginScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Lupa Kata Sandi?'), findsOneWidget);
    });

    testWidgets('ContentResultViewerScreen navigates slides interactively without downloading',
        (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
        ],
      );
      addTearDown(container.dispose);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const ContentResultViewerScreen(
              contentId: 'cnt-ppt-1',
              initialContent: {
                'id': 'cnt-ppt-1',
                'title': 'Perancangan Web Studio 2R1F',
                'contentType': 'PRESENTATION',
                'status': 'DRAFT',
                'subject': 'e bisnis',
                'currentVersion': {
                  'payload': {
                    'title': 'Perancangan Web Studio 2R1F',
                    'slides': [
                      {
                        'slide_number': 1,
                        'layout': 'title_slide',
                        'title': 'Perancangan Web Studio 2R1F',
                        'subtitle': 'Strategi E-Bisnis UMKM',
                        'content': ['Fokus Desain Web'],
                        'speaker_notes': 'Buka presentasi dengan pengenalan studio.',
                        'source_reference': {'page': 6},
                      },
                      {
                        'slide_number': 2,
                        'layout': 'title_content',
                        'title': 'Tiga Prinsip Kerja',
                        'content': ['Ketepatan Solusi', 'Kinerja Tanpa Kompromi'],
                        'speaker_notes': 'Jelaskan tiga prinsip utama.',
                        'source_reference': {'page': 7},
                      },
                    ],
                  },
                },
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Slide 1 / 2'), findsWidgets);
      expect(find.text('Strategi E-Bisnis UMKM'), findsOneWidget);
      expect(find.text('Catatan Pembicara'), findsOneWidget);

      await tester.tap(find.text('Next'));
      await tester.pumpAndSettle();

      expect(find.text('Slide 2 / 2'), findsWidgets);
      expect(find.text('Tiga Prinsip Kerja'), findsOneWidget);
      expect(find.text('Ketepatan Solusi'), findsOneWidget);
    });

    testWidgets('TeacherAiGeneratorScreen shows direct Lihat action on SUCCEEDED jobs',
        (tester) async {
      final container = ProviderContainer(
        overrides: [
          tokenStorageProvider.overrideWithValue(InMemoryTokenStorage()),
          teacherDocumentsProvider.overrideWith((ref) async => const []),
          teacherAiQuotaProvider.overrideWith(
            (ref) async => {'jobsRemainingToday': 10, 'dailyJobLimit': 20},
          ),
          teacherAiJobsProvider.overrideWith(
            (ref) async => [
              {
                'id': 'job-1',
                'status': 'SUCCEEDED',
                'contentType': 'PRESENTATION',
                'progress': 100,
                'generatedContent': {
                  'id': 'cnt-ppt-1',
                  'title': 'Slide Web Design 2R1F',
                  'status': 'DRAFT',
                },
              },
            ],
          ),
          teacherContentsProvider.overrideWith(
            (ref) async => [
              {
                'id': 'cnt-ppt-1',
                'title': 'Slide Web Design 2R1F',
                'contentType': 'PRESENTATION',
                'status': 'DRAFT',
                'subject': 'e bisnis',
              },
            ],
          ),
        ],
      );
      addTearDown(container.dispose);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const TeacherAiGeneratorScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.drag(find.byType(ListView), const Offset(0, -450));
      await tester.pumpAndSettle();

      expect(find.text('Lihat'), findsOneWidget);
      expect(find.byTooltip('Lihat Hasil'), findsOneWidget);
    });
  });
}
