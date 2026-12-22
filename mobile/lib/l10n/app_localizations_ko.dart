// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Korean (`ko`).
class AppLocalizationsKo extends AppLocalizations {
  AppLocalizationsKo([String locale = 'ko']) : super(locale);

  @override
  String get appName => 'Seon 토픽';

  @override
  String get welcomeHeadline => '한국어를 연습하고 TOPIK을 준비하세요';

  @override
  String get createAccount => '회원가입';

  @override
  String get signIn => '로그인';

  @override
  String get chooseLanguage => '언어 선택';

  @override
  String get languageUz => 'Oʻzbekcha';

  @override
  String get languageRu => 'Русский';

  @override
  String get languageEn => 'English';

  @override
  String get languageKo => '한국어';

  @override
  String get back => '뒤로';

  @override
  String get fullName => '이름';

  @override
  String get phone => '전화번호';

  @override
  String get password => '비밀번호';

  @override
  String get showPassword => '비밀번호 표시';

  @override
  String get hidePassword => '비밀번호 숨기기';

  @override
  String get koreanLevel => '한국어 수준';

  @override
  String get levelBeginner => '입문';

  @override
  String get levelTopik1 => 'TOPIK I';

  @override
  String get levelTopik2 => 'TOPIK II';

  @override
  String get continueAction => '계속';

  @override
  String get consentBefore => '계속하면 ';

  @override
  String get consentLink => '개인정보 처리방침';

  @override
  String get consentAfter => '에 동의하게 됩니다';

  @override
  String get privacyPolicy => '개인정보 처리방침';

  @override
  String get privacyEmpty => '개인정보 처리방침이 아직 등록되지 않았습니다.';

  @override
  String get errorNameRequired => '이름을 입력하세요';

  @override
  String get errorPhoneInvalid => '전화번호를 끝까지 입력하세요';

  @override
  String get errorPasswordShort => '비밀번호는 8자 이상이어야 합니다';

  @override
  String get errorPasswordRequired => '비밀번호를 입력하세요';

  @override
  String get errorLevelRequired => '수준을 선택하세요';

  @override
  String get errorPasswordsDiffer => '비밀번호가 일치하지 않습니다';

  @override
  String get smsCodeTitle => 'SMS 코드';

  @override
  String get smsCodeSentBefore => '';

  @override
  String get smsCodeSentAfter => ' 번호로 6자리 코드를 보냈습니다';

  @override
  String get smsCodeField => '6자리 코드';

  @override
  String resendIn(String time) {
    return '코드 다시 보내기 ($time)';
  }

  @override
  String get resend => '코드 다시 보내기';

  @override
  String get codeResent => '코드를 다시 보냈습니다';

  @override
  String get confirm => '확인';

  @override
  String errorWrongCode(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '코드가 맞지 않습니다. $count번 더 시도할 수 있습니다', zero: '코드가 맞지 않습니다. 새 코드를 요청하세요');
    return '$_temp0';
  }

  @override
  String errorTooManySms(int minutes) {
    return 'SMS 요청이 너무 많습니다. $minutes분 후에 다시 시도하세요';
  }

  @override
  String get errorAlreadyRegistered => '이미 가입된 번호입니다';

  @override
  String get errorInvalidCredentials => '전화번호 또는 비밀번호가 맞지 않습니다';

  @override
  String get errorNoAccount => '이 번호로 가입된 계정이 없습니다';

  @override
  String get errorPhoneNotSupported => '우즈베키스탄 전화번호만 사용할 수 있습니다';

  @override
  String get errorNetwork => '인터넷에 연결되어 있지 않습니다. 다시 시도하세요';

  @override
  String get errorGeneric => '문제가 발생했습니다. 다시 시도하세요';

  @override
  String get linkedTitle => '계정이 센터에 연결되었습니다';

  @override
  String get start => '시작하기';

  @override
  String get forgotPassword => '비밀번호를 잊으셨나요?';

  @override
  String get resetPassword => '비밀번호 재설정';

  @override
  String get resetHint => '전화번호를 입력하면 SMS로 코드를 보내 드립니다';

  @override
  String get sendCode => '코드 보내기';

  @override
  String get newPassword => '새 비밀번호';

  @override
  String get repeatPassword => '비밀번호 다시 입력';

  @override
  String get save => '저장';

  @override
  String get passwordSaved => '비밀번호를 저장했습니다';

  @override
  String get setOwnPassword => '내 비밀번호 설정';

  @override
  String get setOwnPasswordBody => '센터에서 받은 비밀번호로 로그인했습니다. 계속하려면 내 비밀번호를 설정하세요.';

  @override
  String get tabHome => '홈';

  @override
  String get tabGame => '게임';

  @override
  String get tabQr => 'QR 코드';

  @override
  String get tabShop => '상점';

  @override
  String get tabMore => '더보기';

  @override
  String get soonTitle => '준비 중';

  @override
  String get notifications => '알림';

  @override
  String get logOut => '로그아웃';

  @override
  String money(String amount) {
    return '$amount숨';
  }

  @override
  String coinsCount(int count, String formatted) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$formatted코인');
    return '$_temp0';
  }

  @override
  String greeting(String name) {
    return '안녕하세요, $name 님';
  }

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '읽지 않은 알림 $count개', zero: '읽지 않은 알림 없음');
    return '$_temp0';
  }

  @override
  String get chooseGroup => '그룹 선택';

  @override
  String get offlineBanner => '인터넷에 연결되어 있지 않습니다. 최신 정보가 아닐 수 있습니다.';

  @override
  String get loadFailedBanner => '정보를 새로 고치지 못했습니다. 아래로 당겨 다시 시도하세요.';

  @override
  String get retry => '다시 시도';

  @override
  String get nextLesson => '다음 수업';

  @override
  String get exam => '시험';

  @override
  String get nothingScheduled => '예정된 수업이 없습니다';

  @override
  String get today => '오늘';

  @override
  String get tomorrow => '내일';

  @override
  String get yesterday => '어제';

  @override
  String get earlier => '이전';

  @override
  String dayAtTime(String day, String time) {
    return '$day $time';
  }

  @override
  String roomNumber(String room) {
    return '$room호';
  }

  @override
  String get weekdays => '월요일,화요일,수요일,목요일,금요일,토요일,일요일';

  @override
  String get months => '1월,2월,3월,4월,5월,6월,7월,8월,9월,10월,11월,12월';

  @override
  String dayMonth(int day, String month) {
    return '$month $day일';
  }

  @override
  String inDays(int count) {
    return '$count일 후';
  }

  @override
  String inHoursMinutes(int hours, int minutes) {
    return '$hours시간 $minutes분 후';
  }

  @override
  String inHours(int hours) {
    return '$hours시간 후';
  }

  @override
  String inMinutes(int minutes) {
    return '$minutes분 후';
  }

  @override
  String get startingNow => '곧 시작합니다';

  @override
  String get rankInGroup => '그룹 내 순위';

  @override
  String rankPlace(int rank) {
    return '$rank위';
  }

  @override
  String rankOf(int count) {
    return '$count명 중, 이번 달';
  }

  @override
  String get rankNone => '이번 달 순위가 아직 없습니다';

  @override
  String get coins => '코인';

  @override
  String coinsThisWeek(String count) {
    return '이번 주 +$count';
  }

  @override
  String get balance => '잔액';

  @override
  String get balancePaid => '납부 완료';

  @override
  String nextPaymentOn(String date) {
    return '다음 납부 $date';
  }

  @override
  String balanceDueBy(String date) {
    return '$date까지 납부';
  }

  @override
  String balanceDebtSince(String date) {
    return '연체, 납부 기한 $date';
  }

  @override
  String get attendance => '출석';

  @override
  String get thisMonth => '이번 달';

  @override
  String get noLessonsYet => '이번 달에는 아직 수업이 없습니다';

  @override
  String levelPill(String level) {
    return '$level 수준';
  }

  @override
  String get mockExamTitle => '모의고사';

  @override
  String get lockedCoins => '잠긴 코인';

  @override
  String get lockedCoinsHint => '센터에 등록하면 사용할 수 있습니다';

  @override
  String get openLessonTitle => '무료 공개 수업';

  @override
  String get bookOpenLesson => '무료 공개 수업 예약';

  @override
  String get voucherTitle => '선물이 도착했습니다!';

  @override
  String voucherPercent(int percent) {
    return '첫 달 $percent% 할인';
  }

  @override
  String voucherFixed(String amount) {
    return '첫 달 $amount 할인';
  }

  @override
  String get voucherTrialWeek => '1주 무료 체험';

  @override
  String validUntil(String date) {
    return '$date까지';
  }

  @override
  String get markAllRead => '모두 읽음으로 표시';

  @override
  String get notificationsEmpty => '아직 알림이 없습니다';

  @override
  String get unread => '읽지 않음';

  @override
  String get editProfile => '프로필 수정';

  @override
  String get leaderboard => '순위표';

  @override
  String get schedule => '시간표';

  @override
  String get payments => '결제';

  @override
  String get coinHistory => '코인 내역';

  @override
  String get myVoucher => '내 바우처';

  @override
  String get openLessons => '공개 수업';

  @override
  String get language => '언어';

  @override
  String get appearance => '화면 모드';

  @override
  String get themeSystem => '시스템';

  @override
  String get themeLight => '라이트';

  @override
  String get themeDark => '다크';

  @override
  String get aboutCentre => '센터 소개';

  @override
  String get aboutEmpty => '센터 소개가 아직 등록되지 않았습니다.';

  @override
  String appVersionLine(String version, String build) {
    return '버전 $version ($build)';
  }

  @override
  String get deleteAccount => '계정 삭제';

  @override
  String get deleteWillBeDeleted => '삭제되는 항목';

  @override
  String get deleteLogin => '로그인 정보';

  @override
  String get deleteCoins => '코인';

  @override
  String get deleteResults => '결과';

  @override
  String get deleteBookings => '공개 수업 예약';

  @override
  String get deleteKept => '센터에 보관되는 항목';

  @override
  String get deletePaymentRecords => '결제 기록';

  @override
  String get deleteAction => '삭제';

  @override
  String get cancel => '취소';

  @override
  String get deleteFailed => '계정을 삭제하지 못했습니다. 다시 시도하세요';

  @override
  String you(String name) {
    return '$name (나)';
  }

  @override
  String get scopeGroup => '내 그룹';

  @override
  String get scopeCentre => '센터';

  @override
  String get periodMonth => '이번 달';

  @override
  String get periodAll => '전체';

  @override
  String ofPeople(int count) {
    return '$count명 중';
  }

  @override
  String get leaderboardEmpty => '아직 순위가 없습니다';

  @override
  String get noGroupYet => '아직 그룹에 속해 있지 않습니다';

  @override
  String get weekdaysShort => '월,화,수,목,금,토,일';

  @override
  String weekRange(String from, String to) {
    return '$from – $to';
  }

  @override
  String get previousWeek => '이전 주';

  @override
  String get nextWeek => '다음 주';

  @override
  String dayWithDate(String weekday, String date) {
    return '$date $weekday';
  }

  @override
  String get cancelled => '취소됨';

  @override
  String get noLessonsThisWeek => '이번 주에는 수업이 없습니다';

  @override
  String timeRange(String from, String to) {
    return '$from–$to';
  }

  @override
  String nextPaymentBy(String date) {
    return '다음 납부 기한 $date';
  }

  @override
  String get balanceDue => '납부 예정';

  @override
  String get balanceDebt => '연체';

  @override
  String get payByCard => '카드로 납부';

  @override
  String get myReceipts => '내 영수증';

  @override
  String get comingSoon => '곧 제공됩니다';

  @override
  String get paymentReceived => '납부 확인';

  @override
  String receiptLine(String date, String number) {
    return '$date · 영수증 $number번';
  }

  @override
  String monthFee(String month) {
    return '$month 수강료';
  }

  @override
  String chargedLine(String date) {
    return '$date · 청구';
  }

  @override
  String get adjustment => '조정';

  @override
  String get monthsNominative => '1월,2월,3월,4월,5월,6월,7월,8월,9월,10월,11월,12월';

  @override
  String get paymentsEmpty => '아직 결제 내역이 없습니다';

  @override
  String get payAtReception => '안내 데스크에서 납부하세요';

  @override
  String get payAtReceptionHint => '현금 또는 카드';

  @override
  String get coinHistoryEmpty => '아직 코인이 없습니다';

  @override
  String get sourceAttendance => '수업 출석';

  @override
  String get sourcePerfectMonth => '개근 보너스';

  @override
  String get sourceOnTime => '기한 내 납부';

  @override
  String get sourceReferral => '친구 등록';

  @override
  String get sourceTeacherAward => '선생님 지급';

  @override
  String get sourceTeacherDeduction => '선생님 차감';

  @override
  String get sourceAdjustment => '센터 조정';

  @override
  String get sourceRewardHold => '주문';

  @override
  String get sourceRewardReturn => '주문 환불';

  @override
  String get sourceGameWin => '게임 승리';

  @override
  String get sourceExam => '모의고사';

  @override
  String get voucherEmpty => '아직 바우처가 없습니다. 첫 모의고사를 마치면 받을 수 있습니다.';

  @override
  String get photo => '사진';

  @override
  String get changePhoto => '사진 변경';

  @override
  String get takePhoto => '카메라';

  @override
  String get chooseFromGallery => '갤러리';

  @override
  String get removePhoto => '사진 삭제';

  @override
  String get cropTitle => '사진 자르기';

  @override
  String get cropHint => '사진을 이동하고 확대하세요';

  @override
  String get done => '완료';

  @override
  String get photoFailed => '사진을 저장하지 못했습니다. 다시 시도하세요';

  @override
  String get photoSaved => '사진을 저장했습니다';

  @override
  String get changePhone => '전화번호 변경';

  @override
  String get newPhone => '새 전화번호';

  @override
  String get phoneChangeHint => '새 번호로 SMS 코드를 보내 드립니다. 코드를 확인하면 번호가 변경됩니다.';

  @override
  String get phoneSame => '현재 사용 중인 번호입니다';

  @override
  String get phoneChanged => '전화번호를 변경했습니다';

  @override
  String get changePassword => '비밀번호 변경';

  @override
  String get staffOnlyHint => '이름, 생년월일, 학부모 정보는 센터 직원만 변경할 수 있습니다.';

  @override
  String get birthDate => '생년월일';

  @override
  String get parentName => '학부모';

  @override
  String get parentPhone => '학부모 전화번호';

  @override
  String fullDate(String day, int year) {
    return '$year년 $day';
  }

  @override
  String weekInMonth(int from, int to, String month) {
    return '$month $from–$to일';
  }

  @override
  String get myOrders => '내 주문';

  @override
  String get shopEmpty => '아직 상품이 없습니다';

  @override
  String get soldOut => '품절';

  @override
  String moreCoinsNeeded(String coins) {
    return '$coins 더 필요';
  }

  @override
  String get shopJoinBanner => '코인을 쓰려면 센터에 등록하세요';

  @override
  String get freeLesson => '무료 수업';

  @override
  String get shopVariant => '옵션';

  @override
  String get chooseVariant => '옵션을 선택하세요';

  @override
  String unitsLeft(int count) {
    return '$count개 남음';
  }

  @override
  String get orderAction => '주문하기';

  @override
  String get confirmOrderTitle => '주문 확인';

  @override
  String get balanceNow => '현재 잔액';

  @override
  String get balanceAfter => '주문 후';

  @override
  String get pickupNote => '상품은 안내 데스크에서 받습니다';

  @override
  String get orderPlaced => '주문이 접수되었습니다';

  @override
  String get orderRequested => '요청됨';

  @override
  String get orderReady => '수령 준비 완료';

  @override
  String get orderGiven => '수령 완료';

  @override
  String get orderRejected => '거절됨';

  @override
  String get orderCancelled => '취소됨';

  @override
  String get pickupNow => '안내 데스크에서 받아 가세요';

  @override
  String givenOn(String date) {
    return '수령 완료, $date';
  }

  @override
  String get coinsReturned => '코인이 반환되었습니다';

  @override
  String get orderCancelDone => '주문이 취소되고 코인이 반환되었습니다';

  @override
  String get cancelOrder => '주문 취소';

  @override
  String get ordersEmpty => '아직 주문이 없습니다';

  @override
  String get shopErrorCoins => '코인이 부족합니다';

  @override
  String get shopErrorSoldOut => '죄송합니다, 품절되었습니다';

  @override
  String get shopErrorNotOnOffer => '더 이상 제공되지 않는 상품입니다';

  @override
  String get shopErrorTooLate => '이 주문은 더 이상 취소할 수 없습니다';

  @override
  String get productGone => '상품을 찾을 수 없습니다';

  @override
  String get qrRotates => '코드는 30초마다 바뀝니다';

  @override
  String get qrShowAtReception => '안내 데스크에서 보여 주세요';

  @override
  String get qrWorksOffline => '인터넷 없이도 작동합니다';

  @override
  String qrTodayArrived(String time) {
    return '오늘: $time 등원';
  }

  @override
  String qrTodayLeft(String time) {
    return '오늘: $time 하원';
  }

  @override
  String get qrTodayNone => '오늘 아직 등원하지 않음';

  @override
  String get qrLockedTitle => 'QR 코드는 센터 학생용입니다';

  @override
  String get qrLockedHint => '센터에 등록하면 사용할 수 있습니다';

  @override
  String get qrBookFreeLesson => '무료 공개 수업 신청';

  @override
  String get qrNeedsInternet => '코드를 처음 받으려면 인터넷에 연결하세요';

  @override
  String get qrCodeLabel => '센터 출입용 QR 코드';

  @override
  String get gameZone => '게임 존';

  @override
  String get gameDuel => '1대1';

  @override
  String get gameExams => '모의고사';

  @override
  String gamePitch(String coins) {
    return '1대1 대결. 승자에게 $coins 지급.';
  }

  @override
  String get gamePitchNoCoins => '1대1 대결: 10문제, 줄을 내 쪽으로 당기세요.';

  @override
  String get gameNoCoinsAppUser => '센터에 등록하기 전에는 코인이 지급되지 않습니다';

  @override
  String get gamePlayNow => '지금 플레이';

  @override
  String get gameChallenge => '같은 반 친구에게 도전';

  @override
  String get gameBankNotReady => '이 과목은 아직 문제가 부족합니다';

  @override
  String gameRewardedWins(int done, int of) {
    return '오늘 보상 승리: $done/$of';
  }

  @override
  String get gameRecent => '최근 대전';

  @override
  String get gameRecentEmpty => '아직 대전이 없습니다';

  @override
  String get gameWin => '승리';

  @override
  String get gameLoss => '패배';

  @override
  String get gameDraw => '무승부';

  @override
  String get gameComputer => '컴퓨터';

  @override
  String get gameSearching => '상대를 찾는 중…';

  @override
  String get gameNobodyFree => '지금은 대전 가능한 상대가 없습니다';

  @override
  String get gamePractice => '컴퓨터와 연습';

  @override
  String get gamePracticeNoCoins => '연습에서는 코인이 지급되지 않습니다';

  @override
  String get gameWaitMore => '더 기다리기';

  @override
  String get gameInvite => '도전';

  @override
  String get gameInviteWaiting => '대기 중…';

  @override
  String gameInviteDeclined(String name) {
    return '$name 님이 도전을 거절했습니다';
  }

  @override
  String gameInviteExpired(String name) {
    return '$name 님이 응답하지 않았습니다';
  }

  @override
  String get gameClassmatesEmpty => '이 반에는 아직 앱을 쓰는 친구가 없습니다';

  @override
  String get gameSearchHint => '검색';

  @override
  String gameInvitedYou(String name) {
    return '$name 님이 게임을 신청했습니다';
  }

  @override
  String get gameAccept => '수락';

  @override
  String get gameDecline => '거절';

  @override
  String get gameInviteGone => '도전 시간이 지났습니다';

  @override
  String get gameInMatch => '지금 대전 중입니다';

  @override
  String get gameGetReady => '준비하세요';

  @override
  String gameQuestionOf(int n, int of) {
    return '$n/$of';
  }

  @override
  String get gameCorrect => '정답!';

  @override
  String get gameCorrectFaster => '정답! 더 빨랐습니다';

  @override
  String get gameCorrectSlower => '정답이지만 상대가 더 빨랐습니다';

  @override
  String get gameWrong => '오답';

  @override
  String get gameTimeUp => '시간 초과';

  @override
  String get gameOpponentAnswered => '상대가 답했습니다';

  @override
  String get gameWaitingOpponent => '상대의 답을 기다리는 중…';

  @override
  String get gameReconnecting => '연결이 끊겼습니다. 다시 연결하는 중…';

  @override
  String get gameMatchGone => '대전을 찾을 수 없습니다';

  @override
  String get gameCancelled => '대전이 취소되었습니다';

  @override
  String get gameBackToLobby => '게임 존으로 돌아가기';

  @override
  String get gameWinTitle => '승리!';

  @override
  String get gameLossTitle => '패배';

  @override
  String get gameDrawTitle => '무승부';

  @override
  String get gameForfeitWin => '상대가 대전을 떠났습니다';

  @override
  String get gameForfeitLoss => '연결이 끊겨 대전이 끝났습니다';

  @override
  String gameCorrectAnswers(int you, int opponent) {
    return '정답 수: $you – $opponent';
  }

  @override
  String get gameLimitReached => '오늘 한도에 도달했습니다 — 코인 미지급';

  @override
  String get gameOpponentNotStudent => '상대가 센터 학생이 아닙니다 — 코인 미지급';

  @override
  String get gamePlayAgain => '다시 플레이';

  @override
  String get gameSeeQuestions => '문제 보기';

  @override
  String get gameQuestions => '문제';

  @override
  String get gameRightAnswer => '정답:';

  @override
  String gameYourAnswer(String answer) {
    return '내 답: $answer';
  }

  @override
  String get gameNoAnswer => '응답 없음';

  @override
  String get gameYou => '나';

  @override
  String gameRopeLabel(int position) {
    return '줄: $position';
  }

  @override
  String gameSecondsLeft(int seconds) {
    return '$seconds초 남음';
  }

  @override
  String get examsEmpty => '이 레벨의 모의고사가 아직 없습니다';

  @override
  String examMeta(int listening, int reading, int minutes) {
    return '듣기 $listening · 읽기 $reading · $minutes분';
  }

  @override
  String examUpToCoins(String coins) {
    return '최대 $coins';
  }

  @override
  String examDone(int correct, int of) {
    return '응시 완료 · $correct/$of';
  }

  @override
  String get examRetake => '다시 응시 (코인 없음)';

  @override
  String get examRetakePlain => '다시 응시';

  @override
  String get examContinue => '이어서 하기';

  @override
  String get examListening => '듣기';

  @override
  String get examReading => '읽기';

  @override
  String examSectionMeta(int questions, int minutes) {
    return '$questions문항 · $minutes분';
  }

  @override
  String get examPractice => 'TOPIK 형식 연습 시험';

  @override
  String get examRules => '규칙';

  @override
  String examRulePlays(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '오디오는 각 $count번 들을 수 있습니다');
    return '$_temp0';
  }

  @override
  String get examRuleClock => '시간은 멈추지 않습니다';

  @override
  String examRuleCoins(String coins) {
    return '정답 하나 = $coins (첫 응시만)';
  }

  @override
  String get examRuleLocked => '코인은 센터에 등록하면 풀립니다';

  @override
  String get examRuleNoCoins => '다시 응시하면 코인이 없습니다';

  @override
  String get examHeadphones => '이어폰을 착용하세요';

  @override
  String get examStart => '시작';

  @override
  String get examNotOpen => '지금은 응시할 수 없는 시험입니다';

  @override
  String examPlaysLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count번 더 들을 수 있습니다');
    return '$_temp0';
  }

  @override
  String get examNoPlaysLeft => '더 들을 수 없습니다';

  @override
  String get examPlay => '오디오 듣기';

  @override
  String get examPlaying => '재생 중…';

  @override
  String get examAudioFailed => '오디오를 재생할 수 없습니다. 다시 시도하세요';

  @override
  String get examFlag => '표시';

  @override
  String get examUnflag => '표시 해제';

  @override
  String get examNext => '다음';

  @override
  String get examSubmitSection => '영역 제출';

  @override
  String get examQuestions => '문제';

  @override
  String get examAnswered => '답함';

  @override
  String get examFlagged => '표시함';

  @override
  String get examUnanswered => '답 안 함';

  @override
  String examQuestionNumber(int number) {
    return '$number번 문제';
  }

  @override
  String get examOpenGrid => '문제 목록';

  @override
  String examTimeLeft(String time) {
    return '남은 시간: $time';
  }

  @override
  String examUnansweredCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '답하지 않은 문제 $count개');
    return '$_temp0';
  }

  @override
  String examChoice(int number) {
    return '$number번 선택지';
  }

  @override
  String get examResult => '결과';

  @override
  String get examTotal => '합계';

  @override
  String get examEstimateLabel => '예상 등급:';

  @override
  String examLevelN(int level) {
    return '$level급';
  }

  @override
  String get examEstimateNote => '연습용 예상이며 공식 TOPIK 결과가 아닙니다';

  @override
  String examCoinsLocked(String coins) {
    return '$coins 잠김';
  }

  @override
  String get examNoCoinsRetake => '다시 응시: 코인 없음';

  @override
  String get examReview => '답안 보기';

  @override
  String get examOfferTitle => '코인을 풀어 보세요';

  @override
  String get examOfferText => '센터에 등록하면 잠긴 코인이 내 잔액으로 옮겨집니다. 무료 공개 수업으로 시작하세요.';

  @override
  String get later => '나중에';

  @override
  String get examYourAnswer => '내 답';

  @override
  String get examRightAnswer => '정답';

  @override
  String get examNotAnswered => '답 안 함';

  @override
  String get examTranscript => '오디오 대본';

  @override
  String get examGone => '시험을 찾을 수 없습니다';

  @override
  String get examBackToList => '시험 목록으로';

  @override
  String get examHeroAllDone => '내 레벨의 시험을 모두 응시했습니다';

  @override
  String get voucherLabel => '바우처';

  @override
  String voucherTrialDays(int days) {
    return '$days일 무료 체험';
  }

  @override
  String get voucherTellCode => '접수처에서 이 코드를 말씀하세요';

  @override
  String get voucherOnePerPerson => '1인당 바우처 1개';

  @override
  String get voucherCopy => '코드 복사';

  @override
  String get voucherCopied => '코드를 복사했습니다';

  @override
  String get voucherExpired => '만료됨';

  @override
  String get voucherUsed => '사용됨';

  @override
  String get openLessonsTitle => '무료 공개 수업';

  @override
  String get openLessonsEmpty => '앞으로 4주간 공개 수업이 없습니다';

  @override
  String openLessonSeatsLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count자리 남음');
    return '$_temp0';
  }

  @override
  String get openLessonFull => '자리 없음';

  @override
  String get openLessonBook => '자리 예약';

  @override
  String get openLessonBooked => '자리를 예약했습니다';

  @override
  String get openLessonCancelHint => '시작 2시간 전까지 취소할 수 있습니다';

  @override
  String get openLessonCancel => '예약 취소';

  @override
  String get openLessonCancelled => '예약을 취소했습니다';

  @override
  String get openLessonCancelClosed => '취소할 수 없습니다. 수업 시작까지 2시간이 남지 않았습니다';

  @override
  String get openLessonYours => '내 예약';

  @override
  String get openLessonOneBooking => '예약은 한 번에 하나만 가능합니다';

  @override
  String get openLessonNext => '다음 수업';

  @override
  String get openLessonEveryLevel => '모든 레벨';

  @override
  String get openLessonErrorFull => '이 수업은 자리가 없습니다';

  @override
  String get openLessonErrorGone => '이 수업은 더 이상 예약할 수 없습니다';

  @override
  String get openLessonErrorHasBooking => '이미 예약이 있습니다';

  @override
  String weekdayAndDate(String weekday, String date) {
    return '$date $weekday';
  }

  @override
  String get amountDue => '납부할 금액';

  @override
  String get nothingDue => '미납 금액이 없습니다';

  @override
  String get cardCopy => '복사';

  @override
  String get cardCopied => '카드 번호를 복사했습니다';

  @override
  String get payStep1 => '은행 앱에서 이 카드로 송금하세요.';

  @override
  String get payStep2 => '영수증을 올리세요.';

  @override
  String get receiptAmount => '금액';

  @override
  String get receiptDate => '날짜';

  @override
  String get receiptGroup => '그룹';

  @override
  String get receiptUpload => '영수증 올리기';

  @override
  String get receiptUploadHint => 'PNG, JPG 또는 PDF, 최대 5MB';

  @override
  String get receiptRemoveFile => '파일 삭제';

  @override
  String get receiptComment => '메모 (선택)';

  @override
  String get receiptSend => '보내기';

  @override
  String get receiptSent => '영수증을 보냈습니다. 확인되면 알려 드립니다.';

  @override
  String get receiptFromCamera => '카메라';

  @override
  String get receiptFromGallery => '갤러리';

  @override
  String get receiptFromFile => 'PDF 파일';

  @override
  String get receiptPending => '확인 중';

  @override
  String get receiptApproved => '승인됨';

  @override
  String receiptRejected(String reason) {
    return '거절됨: $reason';
  }

  @override
  String get receiptsEmpty => '아직 보낸 영수증이 없습니다';

  @override
  String get receiptErrorType => '파일은 PNG, JPG 또는 PDF여야 합니다';

  @override
  String get receiptErrorTooLarge => '파일이 5MB보다 큽니다';

  @override
  String get receiptErrorAmount => '금액을 입력하세요';

  @override
  String get receiptErrorDate => '날짜를 확인하세요';

  @override
  String get receiptErrorGroup => '그룹을 선택하세요';

  @override
  String get payByCardOff => '카드 결제는 아직 사용할 수 없습니다. 접수처에서 결제할 수 있습니다.';

  @override
  String fileSizeMb(String size) {
    return '${size}MB';
  }

  @override
  String fileSizeKb(String size) {
    return '${size}KB';
  }

  @override
  String get moneyUnit => '숨';

  @override
  String get gameVocabulary => '어휘';

  @override
  String get gameTopicTest => '주제 테스트';

  @override
  String get gameVocabularyAbout => '주제의 단어와 뜻을 맞혀 보세요';

  @override
  String get gameDuelAbout => '상대와 10문제, 줄을 내 쪽으로 당기세요';

  @override
  String get gameExamsAbout => 'TOPIK 형식: 듣기와 읽기';

  @override
  String get gameTopicTestAbout => '교재와 주제를 고르고 문제를 풀어 보세요';

  @override
  String get testFromTeacher => '선생님이 낸 테스트';

  @override
  String get testLive => '지금';

  @override
  String get testHomework => '숙제';

  @override
  String testQuestions(int n) {
    return '$n문제';
  }

  @override
  String testDueBy(String when) {
    return '기한: $when';
  }

  @override
  String testPitch(int questions, int seconds) {
    return '$questions문제, 문제당 $seconds초';
  }

  @override
  String testCoinsOnce(String coins) {
    return '주제마다 하루에 한 번 코인을 받습니다: $coins';
  }

  @override
  String get testBook => '교재';

  @override
  String get testTopic => '주제';

  @override
  String testTopicN(int n) {
    return '주제 $n';
  }

  @override
  String get testTopicNotReady => '이 주제는 아직 자료가 부족합니다';

  @override
  String get testPaidToday => '이 주제는 오늘 이미 코인을 받았습니다 — 연습은 코인이 없습니다';

  @override
  String get testOver => '이 테스트는 끝났습니다';

  @override
  String get testGone => '테스트를 찾을 수 없습니다';

  @override
  String testUnanswered(int n) {
    return '답하지 않은 문제: $n';
  }

  @override
  String get testFinish => '제출';

  @override
  String get testCorrect => '정답';
}
