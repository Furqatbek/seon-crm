import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/home_state.dart';
import '../../core/offer_state.dart';
import '../../core/state.dart';
import '../../core/test_state.dart';
import '../../data/exams.dart' show ExamOption;
import '../../data/models.dart';
import '../../data/tests.dart';
import '../../l10n/app_localizations.dart';
import '../../push/notification_routes.dart';
import '../../ui/tokens.dart';
import '../../ui/widgets.dart';
import '../exams/exam_screen.dart';
import '../game/game_widgets.dart';
import '../game/match_screen.dart' show QuestionImage;
import '../home/home_widgets.dart';
import '../more/sub_page.dart';

String testKindName(AppLocalizations l, TestKind kind) => kind == TestKind.vocabulary ? l.gameVocabulary : l.gameTopicTest;

/// "1A · Oila": the book and the topic of a test.
String testTopicLine(String book, String topic) => topic.isEmpty ? book : '$book · $topic';

List<ExamOption> _choices(TestItem item) => [for (final option in item.options) ExamOption(id: option.id, text: option.text)];

/// One test, from its first question to its result: a practice attempt by its
/// id, or the group's test, which the server opens for the student. The server
/// keeps the time: leaving the screen or the app does not stop it.
class TestScreen extends ConsumerStatefulWidget {
  const TestScreen({super.key, this.attemptId, this.testId}) : assert(attemptId != null || testId != null);

  final String? attemptId;
  final String? testId;

  @override
  ConsumerState<TestScreen> createState() => _TestScreenState();
}

class _TestScreenState extends ConsumerState<TestScreen> with WidgetsBindingObserver {
  TestSession? _session;
  Timer? _ticker;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_session != null) return;
    _session = TestSession(
      repository: ref.read(testsRepositoryProvider),
      now: ref.read(clockProvider),
      language: Localizations.localeOf(context).languageCode,
      attemptId: widget.attemptId,
      testId: widget.testId,
    )..addListener(_changed);
    _session!.start();
    // The clock on top moves with the time.
    _ticker = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (mounted && _session?.state?.inProgress == true) setState(() {});
    });
    WidgetsBinding.instance.addObserver(this);
  }

  void _changed() {
    if (!mounted) return;
    if (_session?.state?.inProgress == false && _ticker?.isActive == true) {
      _ticker?.cancel();
      // An App user's first finished test brings their voucher: read it now.
      ref.invalidate(voucherProvider);
    }
    setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Back in front: the time went on meanwhile, and the server says where the attempt is.
    if (state == AppLifecycleState.resumed) unawaited(_session?.refresh());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ticker?.cancel();
    _session
      ?..removeListener(_changed)
      ..dispose();
    super.dispose();
  }

  /// Whatever screen is next shows what the test changed: the topics, and the coins on Home.
  void _refreshOthers() {
    ref.invalidate(testCatalogProvider);
    if (ref.read(authProvider).profile?.role == AccountRole.student) {
      unawaited(ref.read(studentHomeProvider.notifier).refresh());
    } else {
      ref.invalidate(appUserHomeProvider);
    }
  }

  void _leave() {
    if (context.canPop()) return context.pop();
    _refreshOthers();
    context.go(Routes.game);
  }

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    final session = _session!;
    final state = session.state;

    final Widget body;
    if (session.problem != null) {
      body = EmptyState(
        icon: Icons.assignment_outlined,
        title: switch (session.problem!) {
          TestProblem.notForYou || TestProblem.over => l.testOver,
          TestProblem.notEnough => l.testTopicNotReady,
          TestProblem.notFound => l.testGone,
        },
        action: SecondaryButton(label: l.gameBackToLobby, onPressed: _leave),
      );
    } else if (state == null) {
      body = session.reconnecting
          ? EmptyState(
              icon: Icons.wifi_off_outlined,
              title: l.gameReconnecting,
              action: SecondaryButton(label: l.gameBackToLobby, onPressed: _leave),
            )
          : const Padding(padding: EdgeInsets.all(AppSpacing.page), child: Skeleton.card());
    } else if (state.result != null) {
      body = TestResultView(state: state, student: ref.watch(authProvider).profile?.role == AccountRole.student, onLeave: _leave);
    } else {
      body = TestPlayView(session: session, onLeave: _leave);
    }

    return PopScope(
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) _refreshOthers();
      },
      child: Scaffold(
        backgroundColor: c.bg,
        body: SafeArea(child: body),
      ),
    );
  }
}

/// A question of the test: the clock on top, one question, its choices.
class TestPlayView extends StatelessWidget {
  const TestPlayView({super.key, required this.session, required this.onLeave});

  final TestSession session;
  final VoidCallback onLeave;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    final state = session.state!;
    final limit = state.deadline.difference(state.startedAt);
    final left = session.timeLeft;
    final item = session.item;
    final total = session.items.length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (session.reconnecting) StatusBanner(message: l.gameReconnecting),
        Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.page, AppSpacing.x3, AppSpacing.page, AppSpacing.x2),
          child: Row(
            children: [
              // Leaving does not stop the clock: the test waits on the Game tab until its time is up.
              Semantics(
                button: true,
                label: l.back,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: onLeave,
                  child: SizedBox(
                    width: AppSizes.tapTarget,
                    height: AppSizes.tapTarget,
                    child: Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: ExcludeSemantics(
                        child: Icon(Icons.close, color: c.primary, size: AppSizes.icon),
                      ),
                    ),
                  ),
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        testKindName(l, state.kind),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppType.title.copyWith(color: c.text),
                      ),
                    ),
                    Text(
                      testTopicLine(state.book, state.topic),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppType.footnote.copyWith(color: c.textSecondary),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: AppSpacing.x3),
              TimerRing(
                fraction: limit <= Duration.zero ? 0 : left.inMilliseconds / limit.inMilliseconds,
                label: clockOf(left),
                semanticLabel: l.examTimeLeft(clockOf(left)),
                child: Text(
                  clockOf(left),
                  textScaler: TextScaler.noScaling,
                  style: AppType.tabular(AppType.headline.copyWith(color: left <= const Duration(seconds: 30) ? c.danger : c.text)),
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.page),
          child: Row(
            children: [
              Semantics(
                label: l.gameQuestionOf(session.index + 1, total),
                excludeSemantics: true,
                child: Text(
                  '${session.index + 1}/$total',
                  style: AppType.tabular(AppType.body.copyWith(color: c.text, fontWeight: FontWeight.w600)),
                ),
              ),
              const SizedBox(width: AppSpacing.x3),
              Expanded(
                child: ExcludeSemantics(child: ScoreBar(fraction: total == 0 ? 0 : (session.index + 1) / total)),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.x4),
        Expanded(
          child: item == null
              ? const SizedBox()
              : ListView(
                  key: ValueKey(item.index),
                  padding: const EdgeInsets.fromLTRB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.x4),
                  children: [
                    Container(
                      padding: const EdgeInsets.all(AppSpacing.x5),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(AppRadii.card),
                        border: Border.all(color: c.border, width: AppSizes.hairline),
                      ),
                      child: Column(
                        children: [
                          if (item.image != null) ...[QuestionImage(path: item.image!, height: AppSizes.logo), const SizedBox(height: AppSpacing.x3)],
                          Text(
                            item.prompt,
                            textAlign: TextAlign.center,
                            // A word to translate stands large; a question reads as a sentence.
                            style: (state.kind == TestKind.vocabulary ? AppType.largeTitle : AppType.headline).copyWith(color: c.text),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.x4),
                    ExamChoices(options: _choices(item), chosen: session.answerTo(item.index), onChoose: (id) => unawaited(session.choose(item.index, id))),
                  ],
                ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.x4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (session.last && session.answered < total)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.x2),
                  child: Text(
                    l.testUnanswered(total - session.answered),
                    textAlign: TextAlign.center,
                    style: AppType.footnote.copyWith(color: c.textSecondary),
                  ),
                ),
              Row(
                children: [
                  if (session.index > 0) ...[
                    Expanded(
                      child: SecondaryButton(label: l.back, onPressed: () => session.goTo(session.index - 1)),
                    ),
                    const SizedBox(width: AppSpacing.x3),
                  ],
                  Expanded(
                    flex: 2,
                    child: PrimaryButton(
                      label: session.last ? l.testFinish : l.examNext,
                      busy: session.finishing,
                      onPressed: session.last ? () => unawaited(session.finish()) : () => session.goTo(session.index + 1),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// How the test ended: right answers, the coins, and for an App user the offer.
class TestResultView extends StatelessWidget {
  const TestResultView({super.key, required this.state, required this.student, required this.onLeave});

  final TestState state;
  final bool student;
  final VoidCallback onLeave;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    final result = state.result!;
    final total = state.items.length;
    void review() => unawaited(context.push(Routes.testReview(state.attemptId)));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.page, AppSpacing.x4, AppSpacing.page, AppSpacing.x4),
            children: [
              Semantics(
                header: true,
                child: Text(l.examResult, style: AppType.largeTitle.copyWith(color: c.text)),
              ),
              const SizedBox(height: AppSpacing.x1),
              Text('${testKindName(l, state.kind)} · ${testTopicLine(state.book, state.topic)}', style: AppType.footnote.copyWith(color: c.textSecondary)),
              const SizedBox(height: AppSpacing.x5),
              Center(
                child: TimerRing(
                  size: AppSizes.logo,
                  fraction: total == 0 ? 0 : result.correct / total,
                  label: '${result.correct}/$total',
                  semanticLabel: '${l.testCorrect}: ${result.correct}/$total',
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text.rich(
                        TextSpan(
                          text: '${result.correct}',
                          children: [
                            TextSpan(
                              text: '/$total',
                              style: TextStyle(color: c.textSecondary),
                            ),
                          ],
                        ),
                        textScaler: TextScaler.noScaling,
                        style: AppType.tabular(AppType.largeTitle.copyWith(color: c.text)),
                      ),
                      Text(
                        l.testCorrect,
                        textScaler: TextScaler.noScaling,
                        style: AppType.footnote.copyWith(color: c.textSecondary),
                      ),
                    ],
                  ),
                ),
              ),
              if (state.expired) ...[
                const SizedBox(height: AppSpacing.x4),
                Text(
                  l.gameTimeUp,
                  textAlign: TextAlign.center,
                  style: AppType.body.copyWith(color: c.warning, fontWeight: FontWeight.w600),
                ),
              ],
              const SizedBox(height: AppSpacing.x5),
              Center(child: TestCoinsLine(result: result)),
              if (!student) ...[const SizedBox(height: AppSpacing.x4), const ExamOfferCard()],
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.x4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: student
                ? [
                    SecondaryButton(label: l.examReview, onPressed: review),
                    const SizedBox(height: AppSpacing.x3),
                    PrimaryButton(label: l.done, onPressed: onLeave),
                  ]
                : [
                    PrimaryButton(label: l.bookOpenLesson, onPressed: () => context.go(Routes.openLessons)),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: [
                        Flexible(
                          child: LinkButton(label: l.examReview, onPressed: review),
                        ),
                        Flexible(
                          child: LinkButton(label: l.later, onPressed: onLeave),
                        ),
                      ],
                    ),
                  ],
          ),
        ),
      ],
    );
  }
}

/// "+8 coins", "8 coins locked", or why there are none.
class TestCoinsLine extends StatelessWidget {
  const TestCoinsLine({super.key, required this.result});

  final TestResult result;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    if (result.coins <= 0) {
      // Practised before today: said so. No right answers, or tests give no coins: nothing to say.
      if (result.rewarded) return const SizedBox();
      return Text(
        l.testPaidToday,
        textAlign: TextAlign.center,
        style: AppType.footnote.copyWith(color: c.textSecondary),
      );
    }
    final coins = formatCoins(result.coins, l);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.x4, vertical: AppSpacing.x2),
      decoration: BoxDecoration(color: result.coinsLocked ? c.surface : c.primaryTint, borderRadius: BorderRadius.circular(AppRadii.pill)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ExcludeSemantics(
            child: Icon(
              result.coinsLocked ? Icons.lock_outline : Icons.toll_outlined,
              color: result.coinsLocked ? c.textSecondary : c.primary,
              size: AppSizes.icon,
            ),
          ),
          const SizedBox(width: AppSpacing.x2),
          Flexible(
            child: Text(result.coinsLocked ? l.examCoinsLocked(coins) : '+$coins', style: AppType.tabular(AppType.headline.copyWith(color: c.text))),
          ),
        ],
      ),
    );
  }
}

/// A finished attempt, for its review, in the language asked.
final testReviewProvider = FutureProvider.autoDispose.family<TestState, (String, String)>(
  (ref, key) => ref.watch(testsRepositoryProvider).state(key.$1, key.$2),
  retry: (_, _) => null,
);

/// Every question of a finished test with the person's answer and the right one.
class TestReviewScreen extends ConsumerWidget {
  const TestReviewScreen({super.key, required this.attemptId});

  final String attemptId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = AppColors.of(context);
    final l = AppLocalizations.of(context);
    final key = (attemptId, Localizations.localeOf(context).languageCode);
    final loaded = ref.watch(testReviewProvider(key));
    final state = loaded.value;
    final result = state?.result;

    final Widget body;
    if (state == null || result == null) {
      body = loaded.isLoading
          ? const Padding(padding: EdgeInsets.all(AppSpacing.page), child: Skeleton.card())
          : EmptyState(
              icon: Icons.assignment_outlined,
              title: loaded.hasError ? l.errorGeneric : l.testGone,
              action: SecondaryButton(label: l.retry, onPressed: () => ref.invalidate(testReviewProvider(key))),
            );
    } else {
      final review = {for (final item in result.review) item.index: item};
      body = ListView(
        padding: const EdgeInsets.fromLTRB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.x8),
        children: [
          for (final item in state.items)
            Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.x5),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('${item.index + 1}. ${item.prompt}', style: AppType.headline.copyWith(color: c.text)),
                  if (review[item.index]?.chosen == null) ...[
                    const SizedBox(height: AppSpacing.x1),
                    Text(
                      l.examNotAnswered,
                      style: AppType.footnote.copyWith(color: c.danger, fontWeight: FontWeight.w600),
                    ),
                  ],
                  const SizedBox(height: AppSpacing.x2),
                  ExamChoices(options: _choices(item), chosen: review[item.index]?.chosen, correct: review[item.index]?.correct),
                  if ((review[item.index]?.explanation ?? '').isNotEmpty) ...[
                    const SizedBox(height: AppSpacing.x2),
                    Text(review[item.index]!.explanation!, style: AppType.body.copyWith(color: c.textSecondary)),
                  ],
                ],
              ),
            ),
        ],
      );
    }

    return Scaffold(
      backgroundColor: c.bg,
      body: SubPage(title: l.examReview, home: Routes.game, padded: false, child: body),
    );
  }
}
