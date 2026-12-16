// Golden screenshots of the Game tab's four cards (26a, 26b), the topic
// picker (26c), a test question (27a), its result for a student (27b) and an
// App user (27c) and the review (27d): light and dark, in uz, ru, en and ko
// at 390×844, and in Uzbek at 412×915.
//   flutter test --update-goldens test/goldens
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:student/app.dart';
import 'package:student/data/models.dart';
import 'package:student/data/tests.dart';
import 'package:student/features/exams/exam_screen.dart';
import 'package:student/l10n/app_localizations.dart';
import 'package:student/ui/widgets.dart';

import '../support/fake_tests.dart';
import '../support/fakes.dart';
import '../support/game_play.dart';
import '../support/harness.dart';

const themes = ['light', 'dark'];
const languages = ['uz', 'ru', 'en', 'ko'];

typedef Steps = Future<void> Function(WidgetTester tester, TestApp app, GameClock clock, AppLocalizations l);

/// Vocabulary → 1A → Oila → Start.
Future<void> startVocabulary(WidgetTester tester, AppLocalizations l) async {
  await tester.tap(find.text(l.gameVocabulary));
  await settle(tester);
  await tester.tap(find.text('Oila'));
  await settle(tester);
  await tester.tap(find.widgetWithText(PrimaryButton, l.examStart));
  await settle(tester);
}

Future<void> choose(WidgetTester tester, int place) async {
  await tester.tap(find.descendant(of: find.byType(ExamChoices), matching: find.byType(GestureDetector)).at(place));
  await settle(tester);
}

/// Every question answered, the first `right` of them rightly, and handed in.
Future<void> finish(WidgetTester tester, {required int right}) async {
  for (var i = 0; i < 10; i++) {
    await choose(tester, i < right ? 0 : 1);
    await tester.tap(find.byType(PrimaryButton));
    await settle(tester);
  }
}

final scenes = <String, ({bool student, bool assigned, Steps steps})>{
  '26a_game_menu': (student: true, assigned: true, steps: (_, _, _, _) async {}),
  '26b_game_menu_app_user': (student: false, assigned: false, steps: (_, _, _, _) async {}),
  '26c_topic_picker': (
    student: true,
    assigned: false,
    steps: (tester, _, _, l) async {
      await tester.tap(find.text(l.gameVocabulary));
      await settle(tester);
      await tester.tap(find.text('Oila'));
    },
  ),
  '27a_test_question': (
    student: true,
    assigned: false,
    steps: (tester, _, clock, l) async {
      await startVocabulary(tester, l);
      for (var i = 0; i < 2; i++) {
        await choose(tester, 0);
        await tester.tap(find.byType(PrimaryButton));
        await settle(tester);
      }
      await choose(tester, 2);
      await clock.pass(tester, const Duration(seconds: 47));
    },
  ),
  '27b_test_result_student': (
    student: true,
    assigned: false,
    steps: (tester, _, _, l) async {
      await startVocabulary(tester, l);
      await finish(tester, right: 8);
    },
  ),
  '27c_test_result_app_user': (
    student: false,
    assigned: false,
    steps: (tester, _, _, l) async {
      await startVocabulary(tester, l);
      await finish(tester, right: 6);
    },
  ),
  '27d_test_review': (
    student: true,
    assigned: false,
    steps: (tester, _, _, l) async {
      await startVocabulary(tester, l);
      await finish(tester, right: 8);
      await tester.tap(find.text(l.examReview));
    },
  ),
};

Future<void> show(WidgetTester tester, ({bool student, bool assigned, Steps steps}) scene, String theme, String language) async {
  final l = l10n(language);
  final base = scene.student ? studentProfile : appUserProfile;
  final profile = Profile(
    id: base.id,
    fullName: base.fullName,
    role: base.role,
    language: language,
    theme: theme,
    koreanLevel: base.koreanLevel,
    phone: base.phone,
  );
  final clock = GameClock();
  final app = TestApp(
    auth: FakeAuthRepository(signedIn: true, profile: profile),
    preferences: {'language': language, 'theme': theme},
  )..clock = clock.call;
  app.game.now = clock.call;
  if (scene.assigned) {
    app.tests.assigned.addAll([sampleAssigned(clock.t), sampleAssigned(clock.t, live: false, id: 'test-2', kind: TestKind.topic)]);
  }
  await app.pump(tester);
  await openGame(tester, l.tabGame);
  await settle(tester);
  await scene.steps(tester, app, clock, l);
  await settle(tester);
}

void main() {
  for (final scene in scenes.entries) {
    group(scene.key, () {
      for (final theme in themes) {
        for (final language in languages) {
          testWidgets('390x844 $theme $language', (tester) async {
            useScreen(tester, const Size(390, 844));
            await show(tester, scene.value, theme, language);
            expect(tester.takeException(), isNull);
            await expectLater(find.byType(StudentApp), matchesGoldenFile('${scene.key}/390x844_${theme}_$language.png'));
            await tester.pumpWidget(const SizedBox());
          });
        }
        testWidgets('412x915 $theme uz', (tester) async {
          useScreen(tester, const Size(412, 915));
          await show(tester, scene.value, theme, 'uz');
          expect(tester.takeException(), isNull);
          await expectLater(find.byType(StudentApp), matchesGoldenFile('${scene.key}/412x915_${theme}_uz.png'));
          await tester.pumpWidget(const SizedBox());
        });
        // 200% text: nothing is cut or overflows.
        testWidgets('390x844 $theme uz at 200% text', (tester) async {
          useScreen(tester, const Size(390, 844), textScale: 2);
          await show(tester, scene.value, theme, 'uz');
          expect(tester.takeException(), isNull);
          await tester.pumpWidget(const SizedBox());
        });
      }
    });
  }
}
