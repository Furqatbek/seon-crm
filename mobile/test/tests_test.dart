// Topic tests in the app — docs/STUDENT_APP_SPEC.md → "Rules → Topic tests".
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:student/data/tests.dart';
import 'package:student/features/exams/exam_screen.dart';
import 'package:student/features/game/game_widgets.dart';
import 'package:student/features/tests/test_screen.dart';
import 'package:student/features/tests/tests_side.dart';
import 'package:student/push/notification_routes.dart';
import 'package:student/ui/widgets.dart';

import 'support/fake_tests.dart';
import 'support/fakes.dart';
import 'support/game_play.dart';
import 'support/harness.dart';

final l = l10n('uz');
const phone = Size(390, 844);

Future<(TestApp, GameClock)> open(WidgetTester tester, {bool student = true, void Function(TestApp app, GameClock clock)? before}) async {
  useScreen(tester, phone);
  final clock = GameClock();
  final app = gameApp(clock, auth: FakeAuthRepository(signedIn: true, profile: student ? studentProfile : appUserProfile));
  before?.call(app, clock);
  await app.pump(tester);
  await openGame(tester, l.tabGame);
  await settle(tester);
  return (app, clock);
}

Future<void> tapText(WidgetTester tester, String text) async {
  await tester.ensureVisible(find.text(text).first);
  await tester.tap(find.text(text).first);
  await settle(tester);
}

/// From the four cards into the first question of a practice test of 1A's first topic.
Future<void> startPractice(WidgetTester tester, String card) async {
  await tapText(tester, card);
  await tapText(tester, 'Oila');
  await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
  await settle(tester);
}

/// Answers the question on screen and goes on; on the last one, hands in.
Future<void> answerAll(WidgetTester tester, TestApp app, {required int right}) async {
  final attempt = app.tests.attempts.values.last;
  for (var i = 0; i < attempt.items.length; i++) {
    final choice = (i < right ? 0 : 1);
    await tester.tap(
      find.byType(ExamChoices).evaluate().isEmpty
          ? find.byType(TestPlayView)
          : find.descendant(of: find.byType(ExamChoices), matching: find.byType(GestureDetector)).at(choice),
    );
    await settle(tester);
    await tester.tap(find.byType(PrimaryButton));
    await settle(tester);
  }
}

void main() {
  group('choosing a topic', () {
    testWidgets('vocabulary: a book, a topic, Start; a topic with too little material cannot be chosen', (tester) async {
      final (app, _) = await open(tester);
      await tapText(tester, l.gameVocabulary);
      expect(find.text(l.testPitch(10, 30)), findsOneWidget);
      for (final code in ['1A', '1B', '2A', '2B']) {
        expect(find.text(code), findsOneWidget);
      }
      expect(find.byType(TopicTile), findsNWidgets(4));
      // Nothing chosen yet: Start does nothing.
      await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
      await settle(tester);
      expect(app.tests.calls, isNot(contains('start')));
      // Ovqat has 2 words: greyed out.
      await tapText(tester, 'Ovqat');
      await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
      await settle(tester);
      expect(app.tests.calls, isNot(contains('start')));
      // A book whose topics are not named yet shows them by number.
      await tapText(tester, '1B');
      expect(find.text(l.testTopicN(1)), findsOneWidget);
      await tapText(tester, '1A');
      await tapText(tester, 'Maktab');
      await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
      await settle(tester);
      expect(find.byType(TestPlayView), findsOneWidget);
      expect(app.tests.attempts.values.single.kind, TestKind.vocabulary);
      expect(app.tests.attempts.values.single.topicId, 'topic-1A-2');
    });

    testWidgets('a topic test draws on the topic\'s questions: Maktab has words only', (tester) async {
      final (app, _) = await open(tester);
      await tapText(tester, l.gameTopicTest);
      await tapText(tester, 'Maktab');
      await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
      await settle(tester);
      expect(app.tests.calls, isNot(contains('start')));
      await tapText(tester, 'Oila');
      await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
      await settle(tester);
      expect(app.tests.attempts.values.single.kind, TestKind.topic);
    });

    testWidgets('without a connection the list says so and can be asked again', (tester) async {
      final (app, _) = await open(tester, before: (app, _) => app.tests.goOffline());
      await tapText(tester, l.gameVocabulary);
      expect(find.text(l.errorNetwork), findsOneWidget);
      app.tests.failure = null;
      await tapText(tester, l.retry);
      expect(find.byType(TopicTile), findsNWidgets(4));
    });
  });

  group('a practice test', () {
    testWidgets('one question a screen, the clock on top; handing in shows right answers and coins, then the review', (tester) async {
      final (app, clock) = await open(tester);
      await startPractice(tester, l.gameVocabulary);
      expect(find.text('가족'), findsOneWidget);
      expect(find.text('1/10'), findsOneWidget);
      expect(tester.widget<TimerRing>(find.byType(TimerRing)).label, '5:00');
      await clock.pass(tester, const Duration(seconds: 20));
      expect(tester.widget<TimerRing>(find.byType(TimerRing)).label, '4:40');

      await answerAll(tester, app, right: 8);
      final attempt = app.tests.attempts.values.single;
      expect(attempt.over, isTrue);
      expect(attempt.correct, 8);
      expect(find.byType(TestResultView), findsOneWidget);
      expect(tester.widget<TimerRing>(find.byType(TimerRing)).label, '8/10');
      expect(find.text('+8 tanga'), findsOneWidget);
      expect(find.byType(ExamOfferCard), findsNothing);

      await tapText(tester, l.examReview);
      expect(find.byType(TestReviewScreen), findsOneWidget);
      expect(find.textContaining('1. 가족'), findsOneWidget);
    });

    testWidgets('an answer can be changed and an earlier question opened again', (tester) async {
      final (app, _) = await open(tester);
      await startPractice(tester, l.gameTopicTest);
      await tapText(tester, 'Javob B');
      await tapText(tester, l.examNext);
      expect(find.text('2/10'), findsOneWidget);
      await tapText(tester, l.back);
      expect(find.text('1/10'), findsOneWidget);
      await tapText(tester, 'Javob A');
      expect(app.tests.attempts.values.single.answers, {0: 'a'});
    });

    testWidgets('when the time runs out the test is handed in by the server', (tester) async {
      final (app, clock) = await open(tester);
      await startPractice(tester, l.gameTopicTest);
      await tapText(tester, 'Javob A');
      await clock.pass(tester, const Duration(minutes: 5, seconds: 1));
      await settle(tester);
      expect(find.byType(TestResultView), findsOneWidget);
      expect(find.text(l.gameTimeUp), findsOneWidget);
      expect(app.tests.attempts.values.single.correct, 1);
      expect(find.text('+1 tanga'), findsOneWidget);
    });

    testWidgets('a second practice of the same topic today gives no coins, and the list says so', (tester) async {
      final (app, _) = await open(tester);
      await startPractice(tester, l.gameVocabulary);
      await answerAll(tester, app, right: 10);
      expect(find.text('+10 tanga'), findsOneWidget);
      await tapText(tester, l.done);
      expect(find.text(l.testPaidToday), findsOneWidget);
      await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
      await settle(tester);
      await answerAll(tester, app, right: 10);
      expect(find.byType(TestResultView), findsOneWidget);
      expect(find.textContaining('tanga'), findsOneWidget);
      expect(find.text(l.testPaidToday), findsOneWidget);
      expect(app.tests.attempts.values.last.coins, 0);
    });

    testWidgets('an App user: the coins are locked and the voucher is offered', (tester) async {
      final (app, _) = await open(tester, student: false);
      await tapText(tester, l.gameVocabulary);
      expect(find.text(l.gameNoCoinsAppUser), findsOneWidget);
      await tapText(tester, 'Oila');
      await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
      await settle(tester);
      await answerAll(tester, app, right: 6);
      expect(find.text(l.examCoinsLocked('6 tanga')), findsOneWidget);
      expect(find.byType(ExamOfferCard), findsOneWidget);
      expect(find.text(l.voucherTitle), findsOneWidget);
      expect(find.widgetWithText(PrimaryButton, l.bookOpenLesson), findsOneWidget);
    });

    testWidgets('a lost connection is said, and the attempt goes on when it is back', (tester) async {
      final (app, _) = await open(tester);
      await startPractice(tester, l.gameTopicTest);
      app.tests.goOffline();
      await tapText(tester, 'Javob A');
      expect(find.text(l.gameReconnecting), findsOneWidget);
      expect(app.tests.attempts.values.single.answers, isEmpty);
      app.tests.failure = null;
      await tapText(tester, 'Javob A');
      expect(find.text(l.gameReconnecting), findsNothing);
      expect(app.tests.attempts.values.single.answers, {0: 'a'});
    });
  });

  group('a test from the teacher', () {
    testWidgets('sits above the cards with its topic, type and time left; a tap opens it on the group\'s clock', (tester) async {
      final (app, clock) = await open(tester, before: (app, clock) => app.tests.assigned.add(sampleAssigned(clock.t)));
      expect(find.text(l.testFromTeacher), findsOneWidget);
      expect(find.byType(AssignedTestCard), findsOneWidget);
      expect(find.text('1A · Oila'), findsOneWidget);
      expect(find.text(l.testLive), findsOneWidget);
      expect(find.textContaining('12:00'), findsOneWidget);
      await clock.pass(tester, const Duration(seconds: 30));
      expect(find.textContaining('11:30'), findsOneWidget);

      await tester.tap(find.byType(AssignedTestCard));
      await settle(tester);
      expect(find.byType(TestPlayView), findsOneWidget);
      expect(app.tests.attempts.values.single.testId, 'test-1');
      // The whole group shares the clock: what is left of the test's time, not a fresh 15 minutes.
      expect(tester.widget<TimerRing>(find.byType(TimerRing)).label, startsWith('11:'));

      await answerAll(tester, app, right: 9);
      expect(find.text('+9 tanga'), findsOneWidget);
      await tapText(tester, l.done);
      // Handed in: it no longer waits above the cards.
      expect(find.byType(AssignedTestCard), findsNothing);
    });

    testWidgets('homework names the day it is due, and an opened one says Continue', (tester) async {
      final (app, _) = await open(tester, before: (app, clock) => app.tests.assigned.add(sampleAssigned(clock.t, live: false)));
      expect(find.text(l.testHomework), findsOneWidget);
      expect(find.textContaining('Ertaga, 18:00'), findsOneWidget);
      await tester.tap(find.byType(AssignedTestCard));
      await settle(tester);
      expect(tester.widget<TimerRing>(find.byType(TimerRing)).label, '15:00');
      await tester.tap(find.byIcon(Icons.close));
      await settle(tester);
      expect(find.text(l.examContinue), findsOneWidget);
      expect(app.tests.attempts, hasLength(1));
    });

    testWidgets('the push for a new test opens the test itself', (tester) async {
      const id = '0b0e7c1a-5d0f-4a52-9d7e-2f4f8f6f1a11';
      final (app, _) = await open(tester, before: (app, clock) => app.tests.assigned.add(sampleAssigned(clock.t, id: id)));
      app.push.taps.add({'type': 'test_assigned', 'screen': 'test', 'test_id': id});
      await settle(tester);
      expect(find.byType(TestPlayView), findsOneWidget);
      expect(app.tests.attempts.values.single.testId, id);
    });

    testWidgets('a test that is over, or not this person\'s, says so', (tester) async {
      const id = '0b0e7c1a-5d0f-4a52-9d7e-2f4f8f6f1a11';
      final (app, _) = await open(tester);
      app.push.taps.add({'type': 'test_assigned', 'screen': 'test', 'test_id': id});
      await settle(tester);
      expect(find.text(l.testOver), findsOneWidget);
      await tapText(tester, l.gameBackToLobby);
      expect(find.text(l.gameZone), findsOneWidget);
    });
  });

  test('notifications about tests lead to the test or to the Game tab', () {
    const id = '0b0e7c1a-5d0f-4a52-9d7e-2f4f8f6f1a11';
    expect(routeForNotification({'type': 'test_assigned', 'screen': 'test', 'test_id': id}), Routes.assignedTest(id));
    expect(routeForNotification({'type': 'test_assigned', 'screen': 'test', 'test_id': '../../more'}), Routes.game);
    expect(routeForNotification({'type': 'test_result', 'screen': 'game'}), Routes.game);
  });

  test('the catalog and an attempt are read from the server\'s JSON', () {
    final catalog = TestCatalog.fromJson({
      'is_student': true,
      'questions': 10,
      'seconds_per_question': 30,
      'coins_per_correct': 1,
      'min_material': 5,
      'books': [
        {
          'id': 'b',
          'code': '1A',
          'topics': [
            {
              'id': 't',
              'position': 1,
              'title': 'Oila',
              'questions': 4,
              'words': 12,
              'paid_today': ['vocabulary'],
            },
          ],
        },
      ],
      'assigned': [
        {
          'test_id': 'x',
          'kind': 'topic',
          'mode': 'homework',
          'book': '1A',
          'topic': 'Oila',
          'group': 'G',
          'question_count': 20,
          'time_limit_sec': 900,
          'due_at': '2026-11-27T13:00:00+00:00',
          'attempt_id': null,
          'attempt_status': null,
        },
      ],
    });
    final topic = catalog.books.single.topics.single;
    expect(catalog.open(topic, TestKind.vocabulary), isTrue);
    expect(catalog.open(topic, TestKind.topic), isFalse);
    expect(topic.paidToday, {TestKind.vocabulary});
    expect(catalog.assigned.single.live, isFalse);
    expect(catalog.assigned.single.timeLimit, const Duration(minutes: 15));

    final state = TestState.fromJson({
      'attempt_id': 'a',
      'test_id': null,
      'mode': null,
      'kind': 'vocabulary',
      'book': '1A',
      'topic': 'Oila',
      'status': 'expired',
      'started_at': '2026-11-26T10:00:00+00:00',
      'deadline': '2026-11-26T10:05:00+00:00',
      'server_now': '2026-11-26T10:06:00+00:00',
      'total': 1,
      'items': [
        {
          'index': 0,
          'prompt': '가족',
          'image': null,
          'options': [
            {'id': 'a', 'text': 'oila'},
            {'id': 'b', 'text': 'ona'},
          ],
        },
      ],
      'answers': {'0': 'b'},
      'correct': 0,
      'coins': 0,
      'coins_locked': false,
      'rewarded': true,
      'has_voucher': false,
      'review': [
        {'index': 0, 'correct': 'a', 'chosen': 'b', 'explanation': null},
      ],
    });
    expect(state.inProgress, isFalse);
    expect(state.expired, isTrue);
    expect(state.answers, {0: 'b'});
    expect(state.result!.review.single.correct, 'a');
    expect(TestException.fromCode('ET001')?.problem, TestProblem.notEnough);
    expect(TestException.fromCode('ET003')?.problem, TestProblem.notForYou);
    expect(TestException.fromCode('ET004')?.problem, TestProblem.over);
  });
}
