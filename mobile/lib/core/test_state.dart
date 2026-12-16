import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/tests.dart';
import 'game_state.dart' show ServerClock;
import 'state.dart';

/// Set in main.
final testsRepositoryProvider = Provider<TestsRepository>((ref) => throw UnimplementedError('testsRepositoryProvider'));

/// The books with their topics, and the group's tests waiting for the person.
final testCatalogProvider = FutureProvider.autoDispose<TestCatalog>((ref) {
  ref.watch(authProvider.select((auth) => auth.profile?.id));
  return ref.watch(testsRepositoryProvider).catalog();
}, retry: (_, _) => null);

/// One attempt on screen: the question shown, the taps on their way to the
/// server, and the clock. The server decides when it is over and what it gave.
class TestSession extends ChangeNotifier {
  TestSession({required this.repository, required DateTime Function() now, required this.language, String? attemptId, this.testId})
    : assert(attemptId != null || testId != null),
      _attemptId = attemptId,
      _local = now,
      clock = ServerClock(now);

  final TestsRepository repository;

  /// The language the meanings of a vocabulary test are shown in.
  final String language;

  /// The group's test to open, when the attempt is not known yet.
  final String? testId;
  final DateTime Function() _local;
  final ServerClock clock;

  String? _attemptId;
  TestState? _state;
  int _index = 0;
  bool _reconnecting = false;
  TestProblem? _problem;
  bool _finishing = false;
  bool _disposed = false;
  Timer? _deadline;
  final _answers = <int, String>{};
  final _sending = <int>{};

  String? get attemptId => _attemptId;
  TestState? get state => _state;

  /// The server cannot be reached.
  bool get reconnecting => _reconnecting;

  /// Why there is nothing to show: not the person's test, over, or gone.
  TestProblem? get problem => _problem;
  bool get finishing => _finishing;

  /// The place of the question on screen, from 0.
  int get index => _index;
  List<TestItem> get items => _state?.items ?? const [];
  TestItem? get item => _index < items.length ? items[_index] : null;
  String? answerTo(int index) => _answers[index];
  int get answered => _answers.length;
  bool get last => _index >= items.length - 1;

  Duration get timeLeft => _state == null ? Duration.zero : clock.until(_state!.deadline);

  void start() => unawaited(refresh());

  /// Asks the server where the attempt is: at the start, when the app comes
  /// back to the front, and when the time has run out.
  Future<void> refresh() async {
    final sentAt = _local();
    try {
      _attemptId ??= await repository.startAssigned(testId!);
      final next = await repository.state(_attemptId!, language);
      if (_disposed) return;
      _reconnecting = false;
      _take(next, sentAt);
    } on TestException catch (error) {
      if (_disposed) return;
      _problem = error.problem;
      _deadline?.cancel();
      notifyListeners();
    } catch (_) {
      if (_disposed) return;
      _reconnecting = true;
      _deadline?.cancel();
      _deadline = Timer(const Duration(seconds: 3), () => unawaited(refresh()));
      notifyListeners();
    }
  }

  void _take(TestState next, DateTime sentAt) {
    clock.sync(next.serverNow, sentAt: sentAt);
    final first = _state == null;
    _state = next;
    for (final item in next.items) {
      if (_sending.contains(item.index)) continue;
      final chosen = next.answers[item.index];
      chosen == null ? _answers.remove(item.index) : _answers[item.index] = chosen;
    }
    if (first) {
      // Back in an attempt: at the first question still without an answer.
      final open = next.items.indexWhere((item) => !next.answers.containsKey(item.index));
      _index = open < 0 ? 0 : open;
    }
    _deadline?.cancel();
    if (next.inProgress) {
      // A little after, so the server's clock has certainly passed it.
      _deadline = Timer(clock.until(next.deadline) + const Duration(milliseconds: 300), () => unawaited(refresh()));
    }
    notifyListeners();
  }

  void goTo(int index) {
    if (index < 0 || index >= items.length || index == _index) return;
    _index = index;
    notifyListeners();
  }

  /// The player taps a choice; another tap changes it.
  Future<void> choose(int index, String optionId) async {
    if (_state?.inProgress != true || _sending.contains(index) || _attemptId == null) return;
    final before = _answers[index];
    _answers[index] = optionId;
    _sending.add(index);
    notifyListeners();
    try {
      await repository.answer(_attemptId!, index, optionId);
      if (_disposed) return;
      _sending.remove(index);
      _reconnecting = false;
      notifyListeners();
    } on TestException {
      if (_disposed) return;
      // The time ran out meanwhile: the server says how it ended.
      _sending.remove(index);
      before == null ? _answers.remove(index) : _answers[index] = before;
      await refresh();
    } catch (_) {
      if (_disposed) return;
      // Not saved: the screen shows what the server has.
      _sending.remove(index);
      before == null ? _answers.remove(index) : _answers[index] = before;
      _reconnecting = true;
      notifyListeners();
    }
  }

  /// Hands the test in.
  Future<void> finish() async {
    if (_state?.inProgress != true || _finishing || _attemptId == null) return;
    _finishing = true;
    notifyListeners();
    try {
      await repository.finish(_attemptId!);
    } on TestException {
      // Already over: the state says how.
    } catch (_) {
      if (_disposed) return;
      _finishing = false;
      _reconnecting = true;
      notifyListeners();
      return;
    }
    if (_disposed) return;
    _finishing = false;
    await refresh();
  }

  @override
  void dispose() {
    _disposed = true;
    _deadline?.cancel();
    super.dispose();
  }
}
