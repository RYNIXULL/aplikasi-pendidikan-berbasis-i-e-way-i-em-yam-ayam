import 'dart:ui';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/errors/app_failure.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/app_buttons.dart';
import '../../../core/widgets/app_cards.dart';
import '../../../core/widgets/app_states.dart';
import '../../../shared/providers/app_providers.dart';

class ContentResultViewerScreen extends ConsumerStatefulWidget {
  const ContentResultViewerScreen({
    super.key,
    required this.contentId,
    this.initialContent,
  });

  final String contentId;
  final Map<String, dynamic>? initialContent;

  @override
  ConsumerState<ContentResultViewerScreen> createState() => _ContentResultViewerScreenState();
}

class _ContentResultViewerScreenState extends ConsumerState<ContentResultViewerScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _content;
  Map<String, dynamic> _payload = const {};
  bool _listMode = false;

  @override
  void initState() {
    super.initState();
    if (widget.initialContent != null) {
      _applyContent(widget.initialContent!);
      _loading = false;
    } else {
      _load();
    }
  }

  void _applyContent(Map<String, dynamic> data) {
    final currentVer = data['currentVersion'] as Map<String, dynamic>?;
    final payloadMap = currentVer?['payload'] is Map
        ? Map<String, dynamic>.from(currentVer!['payload'] as Map)
        : (data['payload'] is Map
            ? Map<String, dynamic>.from(data['payload'] as Map)
            : <String, dynamic>{});
    _content = data;
    _payload = payloadMap;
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
      _applyContent(data);
    } on DioException catch (e) {
      _error = AppFailure.fromDioError(e).message;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _typeLabel(String type) => switch (type) {
        'PRESENTATION' => 'Slide Presentasi',
        'QUIZ' => 'Kuis & Evaluasi',
        'FLASHCARDS' => 'Flashcards',
        'SUMMARY' => 'Rangkuman',
        'MIND_MAP' => 'Mind Map',
        'WORKSHEET' => 'Worksheet',
        'GAME' => 'Game Edukatif',
        _ => type,
      };

  @override
  Widget build(BuildContext context) {
    final type = (_content?['contentType'] ?? '').toString();
    final title = (_content?['title'] ?? _payload['title'] ?? 'Hasil Generasi AI').toString();
    final status = (_content?['status'] ?? 'DRAFT').toString();
    final supportsPagedToggle = type == 'PRESENTATION' || type == 'FLASHCARDS';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Lihat Hasil AI'),
        actions: [
          if (supportsPagedToggle && !_loading && _error == null)
            IconButton(
              onPressed: () => setState(() => _listMode = !_listMode),
              icon: Icon(_listMode ? LucideIcons.presentation : LucideIcons.layoutList, size: 19),
              tooltip: _listMode ? 'Mode Slide Interaktif' : 'Mode Daftar Semua',
            ),
          IconButton(
            onPressed: () => context.push('/teacher/content/${widget.contentId}'),
            icon: const Icon(LucideIcons.pencil, size: 19),
            tooltip: 'Edit, Ekspor & Bagikan',
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: _loading
            ? const LoadingState(message: 'Memuat hasil generasi AI...')
            : _error != null
                ? ErrorState(message: _error!, onRetry: _load)
                : _buildContentBody(context, type: type, title: title, status: status),
      ),
    );
  }

  Widget _buildContentBody(
    BuildContext context, {
    required String type,
    required String title,
    required String status,
  }) {
    final isApproved = status == 'APPROVED' || status == 'PUBLISHED';
    final header = Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              SubjectBadge(label: _typeLabel(type), color: AppColors.secondary),
              SubjectBadge(
                label: status,
                color: isApproved ? AppColors.success : AppColors.warning,
              ),
              if (_content?['subject'] != null && _content!['subject'].toString().isNotEmpty)
                SubjectBadge(label: _content!['subject'].toString(), color: AppColors.info),
            ],
          ),
          const SizedBox(height: 8),
          Text(title, style: Theme.of(context).textTheme.titleLarge),
        ],
      ),
    );

    if (type == 'PRESENTATION' && !_listMode) {
      return _PresentationSlideDeckViewer(
        header: header,
        payload: _payload,
        onOpenEditor: () => context.push('/teacher/content/${widget.contentId}'),
      );
    }

    if (type == 'FLASHCARDS' && !_listMode) {
      return _FlashcardsInteractiveViewer(
        header: header,
        payload: _payload,
      );
    }

    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        header,
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: switch (type) {
            'PRESENTATION' => _PresentationListViewer(payload: _payload),
            'FLASHCARDS' => _FlashcardsListViewer(payload: _payload),
            'QUIZ' => _QuizInteractiveReader(payload: _payload),
            'MIND_MAP' => _MindMapInteractiveTree(payload: _payload),
            'WORKSHEET' => _WorksheetInteractiveReader(payload: _payload),
            'GAME' => _GameResultReader(payload: _payload),
            _ => _SummaryResultReader(payload: _payload),
          },
        ),
        const SizedBox(height: 16),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: SecondaryButton(
            label: 'Buka Editor, Ekspor & Bagikan ke Kelas',
            icon: LucideIcons.pencil,
            onPressed: () => context.push('/teacher/content/${widget.contentId}'),
          ),
        ),
      ],
    );
  }
}

String _extractPageLabel(dynamic ref) {
  if (ref is Map && ref['page'] != null) return 'Hal. ${ref['page']}';
  return '';
}

class _PresentationSlideDeckViewer extends StatefulWidget {
  const _PresentationSlideDeckViewer({
    required this.header,
    required this.payload,
    required this.onOpenEditor,
  });

  final Widget header;
  final Map<String, dynamic> payload;
  final VoidCallback onOpenEditor;

  @override
  State<_PresentationSlideDeckViewer> createState() => _PresentationSlideDeckViewerState();
}

class _PresentationSlideDeckViewerState extends State<_PresentationSlideDeckViewer> {
  late final PageController _pageCtrl;
  int _currentIndex = 0;

  @override
  void initState() {
    super.initState();
    _pageCtrl = PageController();
  }

  @override
  void dispose() {
    _pageCtrl.dispose();
    super.dispose();
  }

  void _goTo(int index, int total) {
    if (index < 0 || index >= total) return;
    _pageCtrl.animateToPage(
      index,
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) {
    final slides = ((widget.payload['slides'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();

    if (slides.isEmpty) {
      return const EmptyState(
        icon: LucideIcons.presentation,
        title: 'Slide Kosong',
        description: 'Belum ada data slide pada presentasi ini.',
      );
    }

    final safeIndex = _currentIndex.clamp(0, slides.length - 1);

    return Column(
      children: [
        widget.header,
        SizedBox(
          height: 38,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: slides.length,
            separatorBuilder: (_, __) => const SizedBox(width: 6),
            itemBuilder: (context, index) {
              final active = index == safeIndex;
              final slideNum = slides[index]['slide_number'] ?? (index + 1);
              return ChoiceChip(
                label: Text('Slide $slideNum'),
                selected: active,
                visualDensity: VisualDensity.compact,
                onSelected: (_) => _goTo(index, slides.length),
              );
            },
          ),
        ),
        const SizedBox(height: 10),
        Expanded(
          child: PageView.builder(
            controller: _pageCtrl,
            itemCount: slides.length,
            onPageChanged: (i) => setState(() => _currentIndex = i),
            itemBuilder: (context, index) {
              final s = slides[index];
              return SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _SlideCanvasCard(
                      slide: s,
                      index: index,
                      total: slides.length,
                    ),
                    if (s['speaker_notes'] != null && s['speaker_notes'].toString().trim().isNotEmpty) ...[
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  const Icon(LucideIcons.mic, size: 16, color: AppColors.primary),
                                  const SizedBox(width: 8),
                                  Text('Catatan Pembicara',
                                      style: Theme.of(context).textTheme.titleSmall),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                s['speaker_notes'].toString(),
                                style: Theme.of(context).textTheme.bodyMedium,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                    if (s['visual_suggestions'] is List &&
                        (s['visual_suggestions'] as List).isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  const Icon(LucideIcons.image, size: 16, color: AppColors.secondary),
                                  const SizedBox(width: 8),
                                  Text('Saran Visual Slide',
                                      style: Theme.of(context).textTheme.titleSmall),
                                ],
                              ),
                              const SizedBox(height: 6),
                              ...(s['visual_suggestions'] as List).map(
                                (v) => Padding(
                                  padding: const EdgeInsets.only(bottom: 4),
                                  child: Text('- $v', style: Theme.of(context).textTheme.bodyMedium),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              );
            },
          ),
        ),
        _FrostedPagerBar(
          current: safeIndex + 1,
          total: slides.length,
          unitLabel: 'Slide',
          onPrev: safeIndex > 0 ? () => _goTo(safeIndex - 1, slides.length) : null,
          onNext: safeIndex < slides.length - 1 ? () => _goTo(safeIndex + 1, slides.length) : null,
        ),
      ],
    );
  }
}

class _SlideCanvasCard extends StatelessWidget {
  const _SlideCanvasCard({
    required this.slide,
    required this.index,
    required this.total,
  });

  final Map<String, dynamic> slide;
  final int index;
  final int total;

  @override
  Widget build(BuildContext context) {
    final layout = (slide['layout'] ?? 'title_content').toString();
    final isTitleSlide = layout == 'title_slide';
    final isTwoColumn = layout == 'two_column';
    final isSummarySlide = layout == 'summary_slide';
    final title = (slide['title'] ?? '').toString();
    final subtitle = (slide['subtitle'] ?? '').toString();
    final bullets = ((slide['content'] as List?) ?? const []).map((e) => e.toString()).toList();
    final pageLabel = _extractPageLabel(slide['source_reference']);
    final slideNum = slide['slide_number'] ?? (index + 1);

    const navy = Color(0xFF1E3A5F);
    const teal = Color(0xFF0F766E);

    if (isTitleSlide) {
      return Container(
        width: double.infinity,
        constraints: const BoxConstraints(minHeight: 240),
        padding: const EdgeInsets.all(22),
        decoration: BoxDecoration(
          color: navy,
          borderRadius: BorderRadius.circular(18),
          boxShadow: [
            BoxShadow(
              color: navy.withValues(alpha: 0.28),
              blurRadius: 16,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.16),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                'Slide $slideNum / $total',
                style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              title,
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                    height: 1.25,
                  ),
            ),
            if (subtitle.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                subtitle,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: const Color(0xFFCBD5E1),
                      height: 1.4,
                    ),
              ),
            ],
            if (bullets.isNotEmpty) ...[
              const SizedBox(height: 16),
              ...bullets.map(
                (b) => Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('- ', style: TextStyle(color: Color(0xFF93C5FD))),
                      Expanded(
                        child: Text(
                          b,
                          style: const TextStyle(color: Color(0xFFE2E8F0), fontSize: 13, height: 1.35),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            if (pageLabel.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                'Sumber: $pageLabel',
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
              ),
            ],
          ],
        ),
      );
    }

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? const Color(0xFF152033) : const Color(0xFFF8FAFC);
    final titleColor = isDark ? Colors.white : navy;
    final bodyColor = isDark ? const Color(0xFFE2E8F0) : const Color(0xFF1E293B);
    final mutedColor = isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B);

    final half = (bullets.length / 2).ceil();
    final leftBullets = isTwoColumn && bullets.length >= 2 ? bullets.sublist(0, half) : bullets;
    final rightBullets = isTwoColumn && bullets.length >= 2 ? bullets.sublist(half) : const <String>[];

    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(minHeight: 240),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: (isSummarySlide ? teal : navy).withValues(alpha: isDark ? 0.45 : 0.16),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.25 : 0.06),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            height: 6,
            width: double.infinity,
            color: isSummarySlide ? AppColors.primary : teal,
          ),
          Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    SubjectBadge(
                      label: isSummarySlide
                          ? 'Ringkasan'
                          : (isTwoColumn ? '2 Kolom' : 'Materi'),
                      color: isSummarySlide ? AppColors.primary : teal,
                    ),
                    const Spacer(),
                    Text(
                      'Slide $slideNum / $total',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: mutedColor),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  title,
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        color: titleColor,
                        fontWeight: FontWeight.w700,
                      ),
                ),
                if (subtitle.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(subtitle, style: TextStyle(fontSize: 13, color: mutedColor)),
                ],
                const SizedBox(height: 14),
                if (isTwoColumn && rightBullets.isNotEmpty)
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: _BulletList(bullets: leftBullets, color: bodyColor)),
                      const SizedBox(width: 12),
                      Expanded(child: _BulletList(bullets: rightBullets, color: bodyColor)),
                    ],
                  )
                else
                  _BulletList(bullets: bullets, color: bodyColor),
                const SizedBox(height: 14),
                Divider(height: 1, color: mutedColor.withValues(alpha: 0.25)),
                const SizedBox(height: 8),
                Text(
                  pageLabel.isNotEmpty
                      ? 'Sumber: $pageLabel  |  Slide $slideNum'
                      : 'Slide $slideNum',
                  style: TextStyle(fontSize: 11, color: mutedColor),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _BulletList extends StatelessWidget {
  const _BulletList({required this.bullets, required this.color});

  final List<String> bullets;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: bullets
          .map(
            (b) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 6, right: 8),
                    child: Container(
                      width: 6,
                      height: 6,
                      decoration: const BoxDecoration(
                        color: Color(0xFF0F766E),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                  Expanded(
                    child: Text(
                      b,
                      style: TextStyle(fontSize: 14, height: 1.4, color: color),
                    ),
                  ),
                ],
              ),
            ),
          )
          .toList(),
    );
  }
}

class _PresentationListViewer extends StatelessWidget {
  const _PresentationListViewer({required this.payload});

  final Map<String, dynamic> payload;

  @override
  Widget build(BuildContext context) {
    final slides = ((payload['slides'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    if (slides.isEmpty) {
      return const EmptyState(
        icon: LucideIcons.presentation,
        title: 'Slide Kosong',
        description: 'Belum ada data slide pada presentasi ini.',
      );
    }
    return Column(
      children: List.generate(
        slides.length,
        (i) => Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: _SlideCanvasCard(slide: slides[i], index: i, total: slides.length),
        ),
      ),
    );
  }
}

class _FlashcardsInteractiveViewer extends StatefulWidget {
  const _FlashcardsInteractiveViewer({required this.header, required this.payload});

  final Widget header;
  final Map<String, dynamic> payload;

  @override
  State<_FlashcardsInteractiveViewer> createState() => _FlashcardsInteractiveViewerState();
}

class _FlashcardsInteractiveViewerState extends State<_FlashcardsInteractiveViewer> {
  late final PageController _pageCtrl;
  int _index = 0;
  final Set<int> _flipped = {};

  @override
  void initState() {
    super.initState();
    _pageCtrl = PageController();
  }

  @override
  void dispose() {
    _pageCtrl.dispose();
    super.dispose();
  }

  void _goTo(int target, int total) {
    if (target < 0 || target >= total) return;
    _pageCtrl.animateToPage(
      target,
      duration: const Duration(milliseconds: 240),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) {
    final cards = ((widget.payload['cards'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    if (cards.isEmpty) {
      return const EmptyState(
        icon: LucideIcons.layers,
        title: 'Kartu Kosong',
        description: 'Belum ada flashcard pada konten ini.',
      );
    }
    final safeIdx = _index.clamp(0, cards.length - 1);

    return Column(
      children: [
        widget.header,
        Expanded(
          child: PageView.builder(
            controller: _pageCtrl,
            itemCount: cards.length,
            onPageChanged: (i) => setState(() => _index = i),
            itemBuilder: (context, i) {
              final c = cards[i];
              final isBack = _flipped.contains(i);
              final pageLabel = _extractPageLabel(c['source_reference']);
              return Padding(
                padding: const EdgeInsets.all(16),
                child: InkWell(
                  borderRadius: BorderRadius.circular(20),
                  onTap: () {
                    setState(() {
                      if (isBack) {
                        _flipped.remove(i);
                      } else {
                        _flipped.add(i);
                      }
                    });
                  },
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    width: double.infinity,
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      color: isBack
                          ? AppColors.secondary.withValues(alpha: 0.12)
                          : Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: isBack
                            ? AppColors.secondary.withValues(alpha: 0.45)
                            : Theme.of(context).colorScheme.outline.withValues(alpha: 0.3),
                      ),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Wrap(
                          spacing: 8,
                          children: [
                            SubjectBadge(
                              label: isBack ? 'Jawaban' : 'Pertanyaan',
                              color: isBack ? AppColors.secondary : AppColors.primary,
                            ),
                            if (pageLabel.isNotEmpty)
                              SubjectBadge(label: pageLabel, color: AppColors.info),
                          ],
                        ),
                        const SizedBox(height: 20),
                        Expanded(
                          child: Center(
                            child: SingleChildScrollView(
                              child: Text(
                                (isBack ? c['back'] : c['front']).toString(),
                                textAlign: TextAlign.center,
                                style: Theme.of(context).textTheme.titleLarge?.copyWith(height: 1.4),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(LucideIcons.rotateCw, size: 15, color: AppColors.primary),
                            const SizedBox(width: 6),
                            Text(
                              isBack ? 'Ketuk untuk kembali ke pertanyaan' : 'Ketuk kartu untuk melihat jawaban',
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        _FrostedPagerBar(
          current: safeIdx + 1,
          total: cards.length,
          unitLabel: 'Kartu',
          onPrev: safeIdx > 0 ? () => _goTo(safeIdx - 1, cards.length) : null,
          onNext: safeIdx < cards.length - 1 ? () => _goTo(safeIdx + 1, cards.length) : null,
        ),
      ],
    );
  }
}

class _FlashcardsListViewer extends StatelessWidget {
  const _FlashcardsListViewer({required this.payload});

  final Map<String, dynamic> payload;

  @override
  Widget build(BuildContext context) {
    final cards = ((payload['cards'] as List?) ?? const []).whereType<Map>().toList();
    return Column(
      children: List.generate(cards.length, (i) {
        final c = Map<String, dynamic>.from(cards[i]);
        final page = _extractPageLabel(c['source_reference']);
        return Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  children: [
                    SubjectBadge(label: 'Kartu ${i + 1}'),
                    if (page.isNotEmpty) SubjectBadge(label: page, color: AppColors.info),
                  ],
                ),
                const SizedBox(height: 8),
                Text((c['front'] ?? '-').toString(), style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 6),
                Text(
                  (c['back'] ?? '-').toString(),
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppColors.secondary),
                ),
              ],
            ),
          ),
        );
      }),
    );
  }
}

class _QuizInteractiveReader extends StatefulWidget {
  const _QuizInteractiveReader({required this.payload});

  final Map<String, dynamic> payload;

  @override
  State<_QuizInteractiveReader> createState() => _QuizInteractiveReaderState();
}

class _QuizInteractiveReaderState extends State<_QuizInteractiveReader> {
  bool _showAnswerKey = true;

  @override
  Widget build(BuildContext context) {
    final questions = ((widget.payload['questions'] as List?) ?? const []).whereType<Map>().toList();
    if (questions.isEmpty) {
      return const EmptyState(
        icon: LucideIcons.listChecks,
        title: 'Belum Ada Soal',
        description: 'Daftar soal tidak ditemukan pada konten ini.',
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text('Tampilkan Kunci Jawaban & Pembahasan (${questions.length} soal)'),
          value: _showAnswerKey,
          onChanged: (v) => setState(() => _showAnswerKey = v),
        ),
        ...List.generate(questions.length, (i) {
          final q = Map<String, dynamic>.from(questions[i]);
          final opts = (q['options'] as List?) ?? const [];
          final correct = (q['correct_answer'] ?? '').toString();
          final page = _extractPageLabel(q['source_reference']);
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
                  Text((q['question'] ?? '').toString(), style: Theme.of(context).textTheme.titleMedium),
                  if (opts.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    ...opts.map((o) {
                      final text = o.toString();
                      final isRight = _showAnswerKey && text.trim() == correct.trim();
                      return Container(
                        width: double.infinity,
                        margin: const EdgeInsets.only(bottom: 6),
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        decoration: BoxDecoration(
                          color: isRight
                              ? AppColors.success.withValues(alpha: 0.12)
                              : Theme.of(context).colorScheme.surfaceContainerHighest.withValues(alpha: 0.4),
                          borderRadius: BorderRadius.circular(10),
                          border: isRight ? Border.all(color: AppColors.success.withValues(alpha: 0.5)) : null,
                        ),
                        child: Text(
                          text,
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                fontWeight: isRight ? FontWeight.w600 : FontWeight.normal,
                                color: isRight ? AppColors.success : null,
                              ),
                        ),
                      );
                    }),
                  ],
                  if (_showAnswerKey) ...[
                    const SizedBox(height: 8),
                    Text(
                      'Kunci: $correct',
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
                ],
              ),
            ),
          );
        }),
      ],
    );
  }
}

class _SummaryResultReader extends StatelessWidget {
  const _SummaryResultReader({required this.payload});

  final Map<String, dynamic> payload;

  @override
  Widget build(BuildContext context) {
    final shortSummary = (payload['short_summary'] ?? '').toString();
    final points = ((payload['key_points'] as List?) ?? const []).whereType<Map>().toList();
    final sections = ((payload['detailed_summary'] as List?) ?? const []).whereType<Map>().toList();
    final definitions = ((payload['definitions'] as List?) ?? const []).whereType<Map>().toList();
    final conclusions = ((payload['conclusions'] as List?) ?? const []).map((e) => e.toString()).toList();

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
          const SizedBox(height: 12),
          Text('Poin Penting', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 6),
          ...points.map((p) {
            final page = _extractPageLabel(p['source_reference']);
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                dense: true,
                leading: const Icon(LucideIcons.check, size: 16, color: AppColors.secondary),
                title: Text((p['point'] ?? '').toString()),
                trailing: page.isNotEmpty ? SubjectBadge(label: page, color: AppColors.info) : null,
              ),
            );
          }),
        ],
        if (sections.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text('Pembahasan Detail', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 6),
          ...sections.map((s) {
            final page = _extractPageLabel(s['source_reference']);
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            (s['section_title'] ?? '').toString(),
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                        ),
                        if (page.isNotEmpty) SubjectBadge(label: page, color: AppColors.info),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text((s['body'] ?? '').toString(), style: Theme.of(context).textTheme.bodyMedium),
                  ],
                ),
              ),
            );
          }),
        ],
        if (definitions.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text('Definisi Istilah', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 6),
          ...definitions.map((d) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text((d['term'] ?? '').toString(),
                      style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text((d['definition'] ?? '').toString()),
                ),
              )),
        ],
        if (conclusions.isNotEmpty) ...[
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Kesimpulan', style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 6),
                  ...conclusions.map((c) => Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text('- $c', style: Theme.of(context).textTheme.bodyMedium),
                      )),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _MindMapInteractiveTree extends StatelessWidget {
  const _MindMapInteractiveTree({required this.payload});

  final Map<String, dynamic> payload;

  @override
  Widget build(BuildContext context) {
    final root = payload['root'] is Map ? Map<String, dynamic>.from(payload['root'] as Map) : null;
    if (root == null) {
      return const EmptyState(
        icon: LucideIcons.gitFork,
        title: 'Mind Map Kosong',
        description: 'Struktur peta konsep tidak ditemukan.',
      );
    }
    return _MindMapNodeTile(node: root, depth: 0);
  }
}

class _MindMapNodeTile extends StatelessWidget {
  const _MindMapNodeTile({required this.node, required this.depth});

  final Map<String, dynamic> node;
  final int depth;

  @override
  Widget build(BuildContext context) {
    final children = ((node['children'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final page = _extractPageLabel(node['source_reference']);

    return Padding(
      padding: EdgeInsets.only(left: depth * 12.0, bottom: 8),
      child: Card(
        margin: EdgeInsets.zero,
        child: children.isEmpty
            ? ListTile(
                dense: true,
                leading: const Icon(LucideIcons.cornerDownRight, size: 16, color: AppColors.secondary),
                title: Text((node['label'] ?? '').toString()),
                subtitle: node['summary'] != null ? Text(node['summary'].toString()) : null,
                trailing: page.isNotEmpty ? SubjectBadge(label: page, color: AppColors.info) : null,
              )
            : ExpansionTile(
                initiallyExpanded: depth < 2,
                leading: Icon(
                  depth == 0 ? LucideIcons.gitFork : LucideIcons.cornerDownRight,
                  size: 16,
                  color: depth == 0 ? AppColors.primary : AppColors.secondary,
                ),
                title: Text((node['label'] ?? '').toString(),
                    style: Theme.of(context).textTheme.titleMedium),
                subtitle: node['relationship'] != null
                    ? Text('Relasi: ${node['relationship']}')
                    : (node['summary'] != null ? Text(node['summary'].toString()) : null),
                childrenPadding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                children: children.map((c) => _MindMapNodeTile(node: c, depth: depth + 1)).toList(),
              ),
      ),
    );
  }
}

class _WorksheetInteractiveReader extends StatefulWidget {
  const _WorksheetInteractiveReader({required this.payload});

  final Map<String, dynamic> payload;

  @override
  State<_WorksheetInteractiveReader> createState() => _WorksheetInteractiveReaderState();
}

class _WorksheetInteractiveReaderState extends State<_WorksheetInteractiveReader> {
  bool _showRubric = true;

  @override
  Widget build(BuildContext context) {
    final activities = ((widget.payload['activities'] as List?) ?? const []).whereType<Map>().toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (widget.payload['instructions'] != null)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Text(widget.payload['instructions'].toString(),
                  style: Theme.of(context).textTheme.bodyLarge),
            ),
          ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Tampilkan Contoh Jawaban & Rubrik'),
          value: _showRubric,
          onChanged: (v) => setState(() => _showRubric = v),
        ),
        ...List.generate(activities.length, (i) {
          final a = Map<String, dynamic>.from(activities[i]);
          final criteria = ((a['grading_criteria'] as List?) ?? const []).map((e) => e.toString()).toList();
          final page = _extractPageLabel(a['source_reference']);
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 6,
                    children: [
                      SubjectBadge(label: 'Aktivitas ${i + 1}'),
                      SubjectBadge(label: '${a['max_points'] ?? 20} poin', color: AppColors.secondary),
                      if (page.isNotEmpty) SubjectBadge(label: page, color: AppColors.info),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text((a['prompt'] ?? '').toString(), style: Theme.of(context).textTheme.titleMedium),
                  if (_showRubric && a['sample_answer'] != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      'Contoh Jawaban: ${a['sample_answer']}',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppColors.success),
                    ),
                  ],
                  if (_showRubric && criteria.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text('Kriteria Penilaian:', style: Theme.of(context).textTheme.labelLarge),
                    ...criteria.map((cr) => Text('- $cr', style: Theme.of(context).textTheme.bodySmall)),
                  ],
                ],
              ),
            ),
          );
        }),
      ],
    );
  }
}

class _GameResultReader extends StatelessWidget {
  const _GameResultReader({required this.payload});

  final Map<String, dynamic> payload;

  @override
  Widget build(BuildContext context) {
    final items = ((payload['items'] as List?) ?? (payload['entries'] as List?) ?? const [])
        .whereType<Map>()
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    SubjectBadge(
                      label: (payload['game_type'] ?? 'GAME').toString().toUpperCase(),
                      color: AppColors.secondary,
                    ),
                    SubjectBadge(label: '${items.length} item'),
                    SubjectBadge(label: 'Maks ${payload['max_possible_score'] ?? 100} pts'),
                  ],
                ),
                if (payload['instructions'] != null) ...[
                  const SizedBox(height: 10),
                  Text(payload['instructions'].toString(), style: Theme.of(context).textTheme.bodyMedium),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),
        ...List.generate(items.length, (i) {
          final it = Map<String, dynamic>.from(items[i]);
          final mainText = it['left'] != null
              ? '${it['left']}  ->  ${it['right']}'
              : (it['question'] ??
                      it['statement'] ??
                      it['clue'] ??
                      it['card_a'] ??
                      it['word'] ??
                      it.toString())
                  .toString();
          final answerHint = it['answer'] ?? it['correct_answer'] ?? it['is_true'] ?? it['card_b'];
          return Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: CircleAvatar(
                radius: 14,
                backgroundColor: AppColors.primary.withValues(alpha: 0.12),
                child: Text('${i + 1}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
              ),
              title: Text(mainText),
              subtitle: answerHint != null ? Text('Jawaban: $answerHint') : null,
            ),
          );
        }),
      ],
    );
  }
}

class _FrostedPagerBar extends StatelessWidget {
  const _FrostedPagerBar({
    required this.current,
    required this.total,
    required this.unitLabel,
    required this.onPrev,
    required this.onNext,
  });

  final int current;
  final int total;
  final String unitLabel;
  final VoidCallback? onPrev;
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            decoration: BoxDecoration(
              color: (isDark ? const Color(0xFF0F172A) : Colors.white).withValues(alpha: 0.55),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: Colors.white.withValues(alpha: isDark ? 0.16 : 0.45),
              ),
            ),
            child: Row(
              children: [
                TextButton.icon(
                  onPressed: onPrev,
                  icon: const Icon(LucideIcons.chevronLeft, size: 18),
                  label: const Text('Prev'),
                ),
                Expanded(
                  child: Text(
                    '$unitLabel $current / $total',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
                TextButton.icon(
                  onPressed: onNext,
                  icon: const Icon(LucideIcons.chevronRight, size: 18),
                  label: const Text('Next'),
                  iconAlignment: IconAlignment.end,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
