import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/home_state.dart';
import '../../core/state.dart';
import '../../core/test_state.dart';
import '../../core/time.dart';
import '../../data/home.dart';
import '../../data/models.dart';
import '../../data/tests.dart';
import '../../l10n/app_localizations.dart';
import '../../push/notification_routes.dart';
import '../../ui/tokens.dart';
import '../../ui/widgets.dart';
import '../game/game_widgets.dart' show clockOf;
import 'test_screen.dart';

/// Opens a test and, back from it, reads again what it changed.
Future<void> openTestRoute(BuildContext context, WidgetRef ref, String route) async {
  await context.push(route);
  ref.invalidate(testCatalogProvider);
  if (ref.read(authProvider).profile?.role == AccountRole.student) {
    await ref.read(studentHomeProvider.notifier).refresh();
  } else {
    ref.invalidate(appUserHomeProvider);
  }
}

/// Vocabulary or Topic test: a book, one of its topics, Start.
class TestsSide extends ConsumerStatefulWidget {
  const TestsSide({super.key, required this.kind});

  final TestKind kind;

  @override
  ConsumerState<TestsSide> createState() => _TestsSideState();
}

class _TestsSideState extends ConsumerState<TestsSide> {
  String? _bookId;
  String? _topicId;
  bool _starting = false;
  bool _failed = false;

  Future<void> _start(String topicId) async {
    setState(() {
      _starting = true;
      _failed = false;
    });
    try {
      final attemptId = await ref.read(testsRepositoryProvider).start(topicId, widget.kind);
      if (!mounted) return;
      setState(() => _starting = false);
      await openTestRoute(context, ref, Routes.testAttempt(attemptId));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _starting = false;
        _failed = true;
      });
      // The topic may have lost its material meanwhile: the list says.
      ref.invalidate(testCatalogProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    final loaded = ref.watch(testCatalogProvider);
    final catalog = loaded.value;

    if (catalog == null) {
      if (loaded.isLoading) return const Padding(padding: EdgeInsets.all(AppSpacing.page), child: Skeleton.card());
      return EmptyState(
        icon: Icons.wifi_off_outlined,
        title: loaded.error is OfflineException ? l.errorNetwork : l.errorGeneric,
        action: SecondaryButton(label: l.retry, onPressed: () => ref.invalidate(testCatalogProvider)),
      );
    }
    if (catalog.books.isEmpty) return EmptyState(icon: Icons.menu_book_outlined, title: l.testTopicNotReady);

    final book = catalog.books.where((book) => book.id == _bookId).firstOrNull ?? catalog.books.first;
    final topic = book.topics.where((topic) => topic.id == _topicId && catalog.open(topic, widget.kind)).firstOrNull;
    final coins = catalog.coinsPerCorrect > 0 ? formatCoins(catalog.questions * catalog.coinsPerCorrect, l) : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: RefreshIndicator(
            color: c.primary,
            backgroundColor: c.elevated,
            onRefresh: () => ref.refresh(testCatalogProvider.future).then((_) {}, onError: (_) {}),
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.x4),
              children: [
                Text(l.testPitch(catalog.questions, catalog.secondsPerQuestion), style: AppType.body.copyWith(color: c.textSecondary)),
                if (coins != null) ...[
                  const SizedBox(height: AppSpacing.x1),
                  Text(
                    catalog.student ? l.testCoinsOnce(l.examUpToCoins(coins)) : l.gameNoCoinsAppUser,
                    style: AppType.footnote.copyWith(color: c.textSecondary),
                  ),
                ],
                const SizedBox(height: AppSpacing.x4),
                Semantics(
                  header: true,
                  child: Text(l.testBook, style: AppType.headline.copyWith(color: c.text)),
                ),
                const SizedBox(height: AppSpacing.x2),
                Wrap(
                  spacing: AppSpacing.x2,
                  runSpacing: AppSpacing.x2,
                  children: [
                    for (final item in catalog.books)
                      Pill(
                        label: item.code,
                        outlined: true,
                        selected: item.id == book.id,
                        onTap: () => setState(() {
                          _bookId = item.id;
                          _topicId = null;
                        }),
                      ),
                  ],
                ),
                const SizedBox(height: AppSpacing.x4),
                Semantics(
                  header: true,
                  child: Text(l.testTopic, style: AppType.headline.copyWith(color: c.text)),
                ),
                const SizedBox(height: AppSpacing.x2),
                for (final item in book.topics) ...[
                  TopicTile(
                    topic: item,
                    open: catalog.open(item, widget.kind),
                    selected: item.id == topic?.id,
                    paid: item.paidToday.contains(widget.kind),
                    onTap: () => setState(() {
                      _topicId = item.id;
                      _failed = false;
                    }),
                  ),
                  const SizedBox(height: AppSpacing.x2),
                ],
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.page, AppSpacing.x2, AppSpacing.page, AppSpacing.x4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_failed)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.x2),
                  child: Semantics(
                    liveRegion: true,
                    child: Text(
                      l.errorGeneric,
                      textAlign: TextAlign.center,
                      style: AppType.footnote.copyWith(color: c.danger),
                    ),
                  ),
                ),
              Opacity(
                opacity: topic == null ? AppSizes.disabledOpacity : 1,
                child: PrimaryButton(label: l.examStart, busy: _starting, onPressed: topic == null ? null : () => unawaited(_start(topic.id))),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// One topic to choose: greyed out while it has too little to ask.
class TopicTile extends StatelessWidget {
  const TopicTile({super.key, required this.topic, required this.open, required this.selected, required this.paid, required this.onTap});

  final TestTopic topic;
  final bool open;
  final bool selected;

  /// Today's practice of it has already given its coins.
  final bool paid;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    final note = !open ? l.testTopicNotReady : (paid ? l.testPaidToday : null);
    return Semantics(
      button: true,
      enabled: open,
      selected: selected,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: open ? onTap : null,
        child: Opacity(
          opacity: open ? 1 : AppSizes.disabledOpacity,
          child: Container(
            constraints: const BoxConstraints(minHeight: AppSizes.buttonHeight),
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.x4, vertical: AppSpacing.x3),
            decoration: BoxDecoration(
              color: selected ? c.primaryTint : c.bg,
              borderRadius: BorderRadius.circular(AppRadii.card),
              border: Border.all(color: selected ? c.primary : c.border, width: selected ? AppSizes.outline : AppSizes.hairline),
            ),
            child: Row(
              children: [
                Text('${topic.position}', style: AppType.tabular(AppType.headline.copyWith(color: selected ? c.primary : c.textSecondary))),
                const SizedBox(width: AppSpacing.x3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        topic.title.isEmpty ? l.testTopicN(topic.position) : topic.title,
                        style: AppType.body.copyWith(color: c.text, fontWeight: FontWeight.w600),
                      ),
                      if (note != null) Text(note, style: AppType.footnote.copyWith(color: c.textSecondary)),
                    ],
                  ),
                ),
                if (selected)
                  ExcludeSemantics(
                    child: Icon(Icons.check_circle, color: c.primary, size: AppSizes.icon),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A test the teacher gave: its topic and type, and how long is left. A tap opens it.
class AssignedTestCard extends StatelessWidget {
  const AssignedTestCard({super.key, required this.test, required this.now, required this.onOpen});

  final AssignedTest test;
  final DateTime now;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    final left = test.dueAt.difference(now);
    // A live test counts its minutes down; homework names the day it is due.
    final when = test.live ? l.examTimeLeft(clockOf(left.isNegative ? Duration.zero : left)) : l.testDueBy(dayAndTime(test.dueAt, now, l));
    return GradientOutline(
      child: Semantics(
        button: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onOpen,
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.x4),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: AppSpacing.x2,
                        runSpacing: AppSpacing.x1,
                        children: [
                          Pill(label: test.live ? l.testLive : l.testHomework, tone: test.live ? PillTone.danger : PillTone.primary),
                          Pill(label: testKindName(l, test.kind)),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.x2),
                      Text(testTopicLine(test.book, test.topic), style: AppType.headline.copyWith(color: c.text)),
                      const SizedBox(height: AppSpacing.x1),
                      Text(
                        '${l.testQuestions(test.questionCount)} · ${keepTogether(when)}',
                        style: AppType.tabular(AppType.footnote.copyWith(color: c.textSecondary)),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: AppSpacing.x3),
                Text(
                  test.attemptId == null ? l.examStart : l.examContinue,
                  style: AppType.body.copyWith(color: c.primary, fontWeight: FontWeight.w600),
                ),
                ExcludeSemantics(
                  child: Icon(Icons.chevron_right, color: c.primary, size: AppSizes.icon),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
