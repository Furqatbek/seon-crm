import 'package:supabase_flutter/supabase_flutter.dart';

import 'game.dart' show QuestionOption;
import 'home.dart';

// Topic tests — docs/STUDENT_APP_SPEC.md → "Rules → Topic tests". The server
// draws the questions, keeps the clock, marks the answers and gives the coins.
// The right answers are not in anything the app receives until the attempt is
// over. The app shows the state it is told and sends taps.

DateTime _time(Object? value) => DateTime.parse(value! as String).toUtc();
Map<String, dynamic> _map(Object? value) => Map<String, dynamic>.from(value! as Map);
List<Map<String, dynamic>> _list(Object? value) => [for (final item in (value as List? ?? const [])) _map(item)];
int _int(Object? value) => (value as num?)?.toInt() ?? 0;

/// What a test is made of: the topic's questions, or its word list.
enum TestKind {
  topic,
  vocabulary;

  static TestKind parse(Object? value) => value == 'vocabulary' ? vocabulary : topic;
}

/// One of a book's topics, with how much there is to ask about it.
class TestTopic {
  const TestTopic({required this.id, required this.position, required this.title, required this.questions, required this.words, this.paidToday = const {}});

  final String id;

  /// Its place in the book, from 1.
  final int position;
  final String title;

  /// Active questions and words: a test opens once there are enough.
  final int questions;
  final int words;

  /// The types whose practice has already given its coins today.
  final Set<TestKind> paidToday;

  int material(TestKind kind) => kind == TestKind.vocabulary ? words : questions;

  factory TestTopic.fromJson(Map<String, dynamic> json) => TestTopic(
    id: '${json['id']}',
    position: _int(json['position']),
    title: '${json['title'] ?? ''}',
    questions: _int(json['questions']),
    words: _int(json['words']),
    paidToday: {for (final kind in json['paid_today'] as List? ?? const []) TestKind.parse(kind)},
  );
}

class TestBook {
  const TestBook({required this.id, required this.code, required this.topics});

  final String id;

  /// "1A", "1B", "2A", "2B".
  final String code;
  final List<TestTopic> topics;

  factory TestBook.fromJson(Map<String, dynamic> json) =>
      TestBook(id: '${json['id']}', code: '${json['code']}', topics: [for (final topic in _list(json['topics'])) TestTopic.fromJson(topic)]);
}

/// A test the teacher gave the student's group, still to be done.
class AssignedTest {
  const AssignedTest({
    required this.testId,
    required this.kind,
    required this.live,
    required this.book,
    required this.topic,
    required this.group,
    required this.questionCount,
    required this.timeLimit,
    required this.dueAt,
    this.attemptId,
  });

  final String testId;
  final TestKind kind;

  /// Live: one clock for the whole group. Otherwise homework, done by a date.
  final bool live;
  final String book;
  final String topic;
  final String group;
  final int questionCount;
  final Duration timeLimit;
  final DateTime dueAt;

  /// Already opened, and not handed in yet.
  final String? attemptId;

  factory AssignedTest.fromJson(Map<String, dynamic> json) => AssignedTest(
    testId: '${json['test_id']}',
    kind: TestKind.parse(json['kind']),
    live: json['mode'] == 'live',
    book: '${json['book']}',
    topic: '${json['topic'] ?? ''}',
    group: '${json['group'] ?? ''}',
    questionCount: _int(json['question_count']),
    timeLimit: Duration(seconds: _int(json['time_limit_sec'])),
    dueAt: _time(json['due_at']),
    attemptId: json['attempt_id'] as String?,
  );
}

/// The Game tab's tests: the books with their topics, and the group's tests waiting.
class TestCatalog {
  const TestCatalog({
    required this.student,
    required this.questions,
    required this.secondsPerQuestion,
    required this.coinsPerCorrect,
    required this.minMaterial,
    required this.books,
    required this.assigned,
  });

  final bool student;

  /// How a practice test is made.
  final int questions;
  final int secondsPerQuestion;

  /// 0 when tests give no coins.
  final int coinsPerCorrect;

  /// A topic with less than this cannot be practised.
  final int minMaterial;
  final List<TestBook> books;
  final List<AssignedTest> assigned;

  bool open(TestTopic topic, TestKind kind) => topic.material(kind) >= minMaterial;

  factory TestCatalog.fromJson(Map<String, dynamic> json) => TestCatalog(
    student: json['is_student'] == true,
    questions: _int(json['questions']),
    secondsPerQuestion: _int(json['seconds_per_question']),
    coinsPerCorrect: _int(json['coins_per_correct']),
    minMaterial: _int(json['min_material']),
    books: [for (final book in _list(json['books'])) TestBook.fromJson(book)],
    assigned: [for (final test in _list(json['assigned'])) AssignedTest.fromJson(test)],
  );
}

/// One question of an attempt, without its answer.
class TestItem {
  const TestItem({required this.index, required this.prompt, required this.options, this.image});

  final int index;
  final String prompt;
  final String? image;
  final List<QuestionOption> options;

  factory TestItem.fromJson(Map<String, dynamic> json) => TestItem(
    index: _int(json['index']),
    prompt: '${json['prompt'] ?? ''}',
    image: json['image'] as String?,
    options: QuestionOption.listFrom(json['options']),
  );
}

/// What a finished attempt says about one question.
class TestReviewItem {
  const TestReviewItem({required this.index, required this.correct, this.chosen, this.explanation});

  final int index;

  /// The right option's id.
  final String correct;
  final String? chosen;
  final String? explanation;
}

/// How an attempt ended.
class TestResult {
  const TestResult({
    required this.correct,
    required this.coins,
    required this.coinsLocked,
    required this.rewarded,
    required this.hasVoucher,
    required this.review,
  });

  final int correct;
  final int coins;

  /// An App user's coins wait until they join the centre.
  final bool coinsLocked;

  /// False for a practice whose topic has already paid today.
  final bool rewarded;
  final bool hasVoucher;
  final List<TestReviewItem> review;
}

class TestState {
  const TestState({
    required this.attemptId,
    required this.kind,
    required this.book,
    required this.topic,
    required this.inProgress,
    required this.expired,
    required this.startedAt,
    required this.deadline,
    required this.serverNow,
    required this.items,
    required this.answers,
    this.testId,
    this.live = false,
    this.result,
  });

  final String attemptId;

  /// The group's test this attempt belongs to; null for practice.
  final String? testId;
  final bool live;
  final TestKind kind;
  final String book;
  final String topic;
  final bool inProgress;

  /// The time ran out before it was handed in.
  final bool expired;
  final DateTime startedAt;
  final DateTime deadline;
  final DateTime serverNow;
  final List<TestItem> items;

  /// The option chosen for each question, by its index.
  final Map<int, String> answers;
  final TestResult? result;

  factory TestState.fromJson(Map<String, dynamic> json) {
    final inProgress = json['status'] == 'in_progress';
    return TestState(
      attemptId: '${json['attempt_id']}',
      testId: json['test_id'] as String?,
      live: json['mode'] == 'live',
      kind: TestKind.parse(json['kind']),
      book: '${json['book']}',
      topic: '${json['topic'] ?? ''}',
      inProgress: inProgress,
      expired: json['status'] == 'expired',
      startedAt: _time(json['started_at']),
      deadline: _time(json['deadline']),
      serverNow: _time(json['server_now']),
      items: [for (final item in _list(json['items'])) TestItem.fromJson(item)],
      answers: {for (final entry in (json['answers'] as Map? ?? const {}).entries) int.parse('${entry.key}'): '${entry.value}'},
      result: inProgress
          ? null
          : TestResult(
              correct: _int(json['correct']),
              coins: _int(json['coins']),
              coinsLocked: json['coins_locked'] == true,
              rewarded: json['rewarded'] == true,
              hasVoucher: json['has_voucher'] == true,
              review: [
                for (final item in _list(json['review']))
                  TestReviewItem(
                    index: _int(item['index']),
                    correct: '${item['correct']}',
                    chosen: item['chosen'] as String?,
                    explanation: item['explanation'] as String?,
                  ),
              ],
            ),
    );
  }
}

/// What the server refuses, by its error code.
enum TestProblem { notEnough, notForYou, over, notFound }

class TestException implements Exception {
  const TestException(this.problem);

  final TestProblem problem;

  static TestException? fromCode(String? code) => switch (code) {
    'ET001' => const TestException(TestProblem.notEnough),
    'ET003' => const TestException(TestProblem.notForYou),
    'ET004' => const TestException(TestProblem.over),
    'P0002' => const TestException(TestProblem.notFound),
    _ => null,
  };
}

abstract class TestsRepository {
  Future<TestCatalog> catalog();

  /// Starts a practice test of a topic; the attempt's id.
  Future<String> start(String topicId, TestKind kind);

  /// Opens the group's test; the same attempt every time.
  Future<String> startAssigned(String testId);

  Future<TestState> state(String attemptId, String language);

  Future<void> answer(String attemptId, int index, String optionId);

  Future<void> finish(String attemptId);
}

class SupabaseTestsRepository implements TestsRepository {
  SupabaseTestsRepository(this._client);

  final SupabaseClient _client;

  Future<T> _ask<T>(Future<T> Function() call) => reachServer(() async {
    try {
      return await call();
    } on PostgrestException catch (error) {
      throw TestException.fromCode(error.code) ?? error;
    }
  });

  @override
  Future<TestCatalog> catalog() => _ask(() async => TestCatalog.fromJson(_map(await _client.rpc('test_catalog'))));

  @override
  Future<String> start(String topicId, TestKind kind) =>
      _ask(() async => '${await _client.rpc('start_test', params: {'p_topic_id': topicId, 'p_kind': kind.name})}');

  @override
  Future<String> startAssigned(String testId) => _ask(() async => '${await _client.rpc('start_assigned_test', params: {'p_test_id': testId})}');

  @override
  Future<TestState> state(String attemptId, String language) =>
      _ask(() async => TestState.fromJson(_map(await _client.rpc('test_state', params: {'p_attempt_id': attemptId, 'p_lang': language}))));

  @override
  Future<void> answer(String attemptId, int index, String optionId) =>
      _ask(() => _client.rpc('answer_test', params: {'p_attempt_id': attemptId, 'p_index': index, 'p_option_id': optionId}));

  @override
  Future<void> finish(String attemptId) => _ask(() => _client.rpc('finish_test', params: {'p_attempt_id': attemptId}));
}
