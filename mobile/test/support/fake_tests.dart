import 'package:student/data/home.dart';
import 'package:student/data/game.dart' show QuestionOption;
import 'package:student/data/tests.dart';

/// One attempt as the server keeps it: the right answers stay here until it is over.
class FakeTestAttempt {
  FakeTestAttempt({
    required this.id,
    required this.kind,
    required this.book,
    required this.topicId,
    required this.topic,
    required this.items,
    required this.startedAt,
    required this.deadline,
    this.testId,
    this.live = false,
  });

  final String id;
  final String? testId;
  final bool live;
  final TestKind kind;
  final String book;
  final String topicId;
  final String topic;
  final List<TestItem> items;
  final DateTime startedAt;
  final DateTime deadline;
  final answers = <int, String>{};
  bool over = false;
  bool expired = false;
  int correct = 0;
  int coins = 0;
  bool rewarded = false;
}

/// The words of the sample topic, as a vocabulary test asks them.
const sampleWords = [
  ('가족', 'oila', 'семья', 'family'),
  ('어머니', 'ona', 'мать', 'mother'),
  ('아버지', 'ota', 'отец', 'father'),
  ('형', 'aka', 'старший брат', 'older brother'),
  ('동생', 'uka yoki singil', 'младший брат или сестра', 'younger sibling'),
  ('할머니', 'buvi', 'бабушка', 'grandmother'),
  ('할아버지', 'bobo', 'дедушка', 'grandfather'),
  ('친구', 'doʻst', 'друг', 'friend'),
  ('선생님', 'oʻqituvchi', 'учитель', 'teacher'),
  ('학생', 'oʻquvchi', 'ученик', 'student'),
];

/// Four books of four topics; the first topic of 1A is named and has material,
/// the second has words only, the rest have too little.
List<TestBook> sampleBooks({Set<TestKind> paidToday = const {}}) => [
  for (final code in ['1A', '1B', '2A', '2B'])
    TestBook(
      id: 'book-$code',
      code: code,
      topics: [
        for (var n = 1; n <= 4; n++)
          TestTopic(
            id: 'topic-$code-$n',
            position: n,
            title: code == '1A' ? const ['Oila', 'Maktab', 'Ovqat', 'Ob-havo'][n - 1] : '',
            questions: code == '1A' && n == 1 ? 24 : (code == '1A' && n == 3 ? 12 : 0),
            words: code == '1A' && n <= 2 ? 30 : 2,
            paidToday: code == '1A' && n == 1 ? paidToday : const {},
          ),
      ],
    ),
];

/// The test server: draws the questions, keeps the clock, marks and pays.
/// The right choice of every question is 'a'.
class FakeTestsRepository implements TestsRepository {
  FakeTestsRepository({required this.now, required this.student});

  DateTime Function() now;
  final bool student;
  int questions = 10;
  int secondsPerQuestion = 30;
  int coinsPerCorrect = 1;
  List<TestBook> books = sampleBooks();
  final assigned = <AssignedTest>[];
  final attempts = <String, FakeTestAttempt>{};

  /// Topics and types whose practice has paid today.
  final paid = <(String, TestKind)>{};

  /// Called when an attempt is over: an App user's first one brings the voucher.
  void Function()? onFinished;
  bool hasVoucher = false;

  /// Every call fails with this while it is set: the phone is offline.
  Object? failure;
  final calls = <String>[];

  void goOffline() => failure = const OfflineException();

  Future<T> _call<T>(String name, T Function() run) async {
    calls.add(name);
    if (failure != null) throw failure!;
    return run();
  }

  List<TestItem> _items(TestKind kind, int count, String language) => [
    for (var i = 0; i < count; i++)
      if (kind == TestKind.vocabulary)
        TestItem(
          index: i,
          prompt: sampleWords[i % sampleWords.length].$1,
          options: [
            for (final (place, id) in ['a', 'b', 'c', 'd'].indexed)
              QuestionOption(id: id, text: _meaning(sampleWords[(i + place) % sampleWords.length], language)),
          ],
        )
      else
        TestItem(
          index: i,
          prompt: '${i + 1}-savol: toʻgʻri javobni tanlang',
          options: [
            for (final id in ['a', 'b', 'c', 'd']) QuestionOption(id: id, text: 'Javob ${id.toUpperCase()}'),
          ],
        ),
  ];

  static String _meaning((String, String, String, String) word, String language) => switch (language) {
    'ru' => word.$3,
    'en' || 'ko' => word.$4,
    _ => word.$2,
  };

  TestTopic? _topic(String id) => books.expand((book) => book.topics).where((topic) => topic.id == id).firstOrNull;

  TestCatalog get _catalog => TestCatalog(
    student: student,
    questions: questions,
    secondsPerQuestion: secondsPerQuestion,
    coinsPerCorrect: coinsPerCorrect,
    minMaterial: 5,
    books: [
      for (final book in books)
        TestBook(
          id: book.id,
          code: book.code,
          topics: [
            for (final topic in book.topics)
              TestTopic(
                id: topic.id,
                position: topic.position,
                title: topic.title,
                questions: topic.questions,
                words: topic.words,
                paidToday: {
                  ...topic.paidToday,
                  for (final kind in TestKind.values)
                    if (paid.contains((topic.id, kind))) kind,
                },
              ),
          ],
        ),
    ],
    assigned: [
      for (final test in assigned)
        if (test.dueAt.isAfter(now()) && attempts.values.where((attempt) => attempt.testId == test.testId && attempt.over).isEmpty)
          AssignedTest(
            testId: test.testId,
            kind: test.kind,
            live: test.live,
            book: test.book,
            topic: test.topic,
            group: test.group,
            questionCount: test.questionCount,
            timeLimit: test.timeLimit,
            dueAt: test.dueAt,
            attemptId: attempts.values.where((attempt) => attempt.testId == test.testId).firstOrNull?.id,
          ),
    ],
  );

  void _grade(FakeTestAttempt attempt, {bool expired = false}) {
    if (attempt.over) return;
    attempt
      ..over = true
      ..expired = expired
      ..correct = attempt.answers.values.where((answer) => answer == 'a').length;
    final key = (attempt.topicId, attempt.kind);
    attempt.rewarded = attempt.testId != null || !paid.contains(key) && !(_topic(attempt.topicId)?.paidToday.contains(attempt.kind) ?? false);
    if (attempt.rewarded) {
      attempt.coins = attempt.correct * coinsPerCorrect;
      if (attempt.testId == null) paid.add(key);
    }
    onFinished?.call();
  }

  FakeTestAttempt _mine(String id) {
    final attempt = attempts[id];
    if (attempt == null) throw const TestException(TestProblem.notFound);
    if (!attempt.over && !now().isBefore(attempt.deadline)) _grade(attempt, expired: true);
    return attempt;
  }

  @override
  Future<TestCatalog> catalog() => _call('catalog', () => _catalog);

  @override
  Future<String> start(String topicId, TestKind kind) => _call('start', () {
    final topic = _topic(topicId);
    final book = books.firstWhere((book) => book.topics.any((topic) => topic.id == topicId));
    if (topic == null || topic.material(kind) < 5) throw const TestException(TestProblem.notEnough);
    final id = 'attempt-${attempts.length + 1}';
    attempts[id] = FakeTestAttempt(
      id: id,
      kind: kind,
      book: book.code,
      topicId: topicId,
      topic: topic.title,
      items: _items(kind, questions, 'uz'),
      startedAt: now(),
      deadline: now().add(Duration(seconds: questions * secondsPerQuestion)),
    );
    return id;
  });

  @override
  Future<String> startAssigned(String testId) => _call('startAssigned', () {
    final existing = attempts.values.where((attempt) => attempt.testId == testId).firstOrNull;
    if (existing != null) return existing.id;
    final test = assigned.where((test) => test.testId == testId).firstOrNull;
    if (!student || test == null || !test.dueAt.isAfter(now())) throw const TestException(TestProblem.notForYou);
    final id = 'attempt-${attempts.length + 1}';
    final byOwnClock = now().add(test.timeLimit);
    attempts[id] = FakeTestAttempt(
      id: id,
      testId: testId,
      live: test.live,
      kind: test.kind,
      book: test.book,
      topicId: 'topic-${test.book}-1',
      topic: test.topic,
      items: _items(test.kind, test.questionCount, 'uz'),
      startedAt: now(),
      deadline: test.live || test.dueAt.isBefore(byOwnClock) ? test.dueAt : byOwnClock,
    );
    return id;
  });

  @override
  Future<TestState> state(String attemptId, String language) => _call('state', () {
    final attempt = _mine(attemptId);
    return TestState(
      attemptId: attempt.id,
      testId: attempt.testId,
      live: attempt.live,
      kind: attempt.kind,
      book: attempt.book,
      topic: attempt.topic,
      inProgress: !attempt.over,
      expired: attempt.expired,
      startedAt: attempt.startedAt,
      deadline: attempt.deadline,
      serverNow: now(),
      items: _items(attempt.kind, attempt.items.length, language),
      answers: Map.of(attempt.answers),
      result: !attempt.over
          ? null
          : TestResult(
              correct: attempt.correct,
              coins: attempt.coins,
              coinsLocked: !student,
              rewarded: attempt.rewarded,
              hasVoucher: hasVoucher,
              review: [for (final item in attempt.items) TestReviewItem(index: item.index, correct: 'a', chosen: attempt.answers[item.index])],
            ),
    );
  });

  @override
  Future<void> answer(String attemptId, int index, String optionId) => _call('answer', () {
    final attempt = _mine(attemptId);
    if (attempt.over) throw const TestException(TestProblem.over);
    attempt.answers[index] = optionId;
  });

  @override
  Future<void> finish(String attemptId) => _call('finish', () => _grade(_mine(attemptId)));
}

/// A test the teacher gave group "TOPIK II — B": live with 12 minutes left, or homework due tomorrow evening.
AssignedTest sampleAssigned(DateTime now, {bool live = true, String id = 'test-1', TestKind kind = TestKind.vocabulary}) => AssignedTest(
  testId: id,
  kind: kind,
  live: live,
  book: '1A',
  topic: 'Oila',
  group: 'TOPIK II — B',
  questionCount: 10,
  timeLimit: const Duration(minutes: 15),
  dueAt: live ? now.add(const Duration(minutes: 12)) : DateTime.utc(now.year, now.month, now.day + 1, 13),
);
