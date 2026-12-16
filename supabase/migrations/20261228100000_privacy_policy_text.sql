-- A privacy policy to start from, for the student app and the public page
-- /privacy. Written only into a language the owner has left empty; the owner
-- edits it in Settings → About and Privacy.

update public.centre_settings
set privacy_policy = privacy_policy || jsonb_build_object('uz', $pp$Ushbu siyosat Seon Topik ilovasi qanday maʼlumotlarni toʻplashi va nima uchun toʻplashini tushuntiradi. Ilova oʻquv markaziga tegishli; undan markaz oʻquvchilari va koreys tilini mashq qilmoqchi boʻlganlar foydalanadi.

Biz nimalarni toʻplaymiz
• Telefon raqami va ism: tizimga kirish uchun va, markaz oʻquvchilari uchun, hisobni oʻquvchi yozuviga bogʻlash uchun.
• Koreys tili darajasi va interfeys tili: savollar va imtihonlarni hamda xabarlar tilini tanlash uchun.
• Profil rasmi, agar qoʻshsangiz: uni guruhdoshlar va markaz xodimlari koʻradi.
• Oʻyinlar, testlar va sinov imtihonlaridagi javoblar va natijalar: ballar, tangalar va reytinglar uchun.
• Tangalar, doʻkondagi buyurtmalar, ochiq darslarga yozilishlar va vaucherlar: shu imkoniyatlar ishlashi uchun.
• Siz yuborgan toʻlov cheklari (rasm yoki PDF, summa, sana, izoh): xodimlar kartaga oʻtkazmani tasdiqlashi uchun. Karta raqamlari ilovaga kiritilmaydi.
• Qurilmaning push-tokeni: bildirishnomalar uchun, Firebase Cloud Messaging orqali.

Oʻquvchi yana nimalarni koʻradi
Davomat, dars jadvali, balans, hisoblangan summalar va toʻlovlar markazning oʻz yozuvlaridan olinadi. Ilova ularni bogʻlangan oʻquvchiga koʻrsatadi, lekin toʻplamaydi.

Biz nima qilmaymiz
Reklama, analitika va kuzatuv yoʻq. Maʼlumotlaringizni sotmaymiz va boshqa kompaniyalarga bermaymiz. Kamera va galereya faqat profil rasmi yoki chekni tanlaganingizda ochiladi. Ilova kontaktlaringiz va joylashuvingizni oʻqimaydi.

Maʼlumotlar qayerda saqlanadi
Maʼlumotlar shifrlangan aloqa (HTTPS) orqali yuboriladi va markazning maʼlumotlar bazasi serverlarida saqlanadi. Ularni faqat markaz xodimlari, har biri oʻz roli doirasida koʻradi.

Hisobni oʻchirish
Ilovada: Boshqa → Hisobni oʻchirish. Hisob darhol oʻchiriladi: login, profil va uning rasmi, bildirishnomalar, oʻyin va imtihon natijalari, ochiq darslarga yozilishlar. Markaz oʻqish va toʻlovlar haqidagi oʻz yozuvlarini saqlaydi, ular endi hech qaysi loginga bogʻlanmagan. Ilovasiz oʻchirish uchun markaz maʼmuriyatiga murojaat qiling.

Bolalar
Ilova 13 yosh va undan katta oʻquvchilar uchun moʻljallangan. Kichik yoshdagi oʻquvchilarning ota-onalari xabarlarni markazning Telegram boti orqali oladi.

Oʻzgarishlar va savollar
Siyosat oʻzgarsa, yangi matn shu yerda va ilovada paydo boʻladi. Savollar boʻyicha markaz maʼmuriyatiga murojaat qiling.$pp$)
where btrim(coalesce(privacy_policy ->> 'uz', '')) = '';

update public.centre_settings
set privacy_policy = privacy_policy || jsonb_build_object('ru', $pp$Эта политика объясняет, какие данные собирает приложение Seon Topik и зачем. Приложение принадлежит учебному центру; им пользуются его ученики и те, кто хочет практиковать корейский язык.

Что мы собираем
• Номер телефона и имя: для входа и, для учеников центра, для связи аккаунта с записью ученика.
• Уровень корейского и язык интерфейса: чтобы подбирать вопросы и экзамены и язык сообщений.
• Фото профиля, если вы его добавили: его видят одногруппники и сотрудники центра.
• Ответы и результаты игр, тестов и пробных экзаменов: для баллов, монет и рейтингов.
• Монеты, заказы в магазине, записи на открытые уроки и ваучеры: чтобы эти функции работали.
• Чеки об оплате, которые вы отправляете (фото или PDF, сумма, дата, комментарий): чтобы сотрудники подтвердили перевод на карту. Номера карт в приложении не вводятся.
• Push-токен устройства: для уведомлений, через Firebase Cloud Messaging.

Что ещё видит ученик
Посещаемость, расписание, баланс, начисления и оплаты берутся из записей центра. Приложение показывает их привязанному ученику, но не собирает.

Чего мы не делаем
Нет рекламы, аналитики и отслеживания. Мы не продаём ваши данные и не передаём их другим компаниям. Камера и галерея открываются только когда вы выбираете фото профиля или чек. Приложение не читает контакты и местоположение.

Где хранятся данные
Данные передаются по зашифрованному соединению (HTTPS) и хранятся на серверах базы данных центра. Их видят только сотрудники центра, каждый в пределах своей роли.

Удаление аккаунта
В приложении: Ещё → Удалить аккаунт. Аккаунт удаляется сразу: логин, профиль и фото, уведомления, результаты игр и экзаменов, записи на открытые уроки. Центр сохраняет свои записи об учёбе и оплатах, уже не связанные ни с каким логином. Без приложения обратитесь к администрации центра.

Дети
Приложение предназначено для учеников от 13 лет. Родители младших учеников получают сообщения через Telegram-бот центра.

Изменения и вопросы
Если политика изменится, новый текст появится здесь и в приложении. По любым вопросам обращайтесь к администрации центра.$pp$)
where btrim(coalesce(privacy_policy ->> 'ru', '')) = '';

update public.centre_settings
set privacy_policy = privacy_policy || jsonb_build_object('en', $pp$This policy explains what the Seon Topik app collects and why. The app belongs to the education centre and is used by its students and by people who want to practise Korean.

What we collect
• Phone number and name: to sign you in and, for the centre's students, to link the account to the student record.
• Korean level and interface language: to choose questions and exams and the language of messages.
• Profile photo, if you add one: shown to classmates and to the centre's staff.
• Answers and results of games, tests and mock exams: for scores, coins and leaderboards.
• Coins, shop orders, open lesson bookings and vouchers: for these features to work.
• Payment receipts you send (a photo or PDF, the amount, the date, a comment): so the staff can confirm a card transfer. Card numbers are never entered in the app.
• A push token of your device: to send notifications, through Firebase Cloud Messaging.

What a student also sees
Attendance, schedule, balance, charges and payments come from the centre's own records. The app shows them to the linked student; it does not collect them.

What we do not do
No advertising, no analytics and no tracking. We do not sell your data or share it with other companies. The camera and the photo library open only when you choose a profile photo or a receipt. The app does not read your contacts or location.

Where the data is kept
Data is sent over an encrypted connection (HTTPS) and kept on the centre's database servers. Only the centre's staff see it, each within their role.

Deleting your account
In the app: More → Delete account. The account is removed at once: the login, the profile and its photo, notifications, game and exam results, and open lesson bookings. The centre keeps its own records of study and payments, no longer tied to any login. Without the app, ask the centre's administration.

Children
The app is meant for students aged 13 and older. Parents of younger students receive messages through the centre's Telegram bot.

Changes and questions
When this policy changes, the new text appears here and in the app. For any question, contact the centre's administration.$pp$)
where btrim(coalesce(privacy_policy ->> 'en', '')) = '';

update public.centre_settings
set privacy_policy = privacy_policy || jsonb_build_object('ko', $pp$이 방침은 Seon Topik 앱이 어떤 정보를 수집하고 왜 수집하는지 설명합니다. 이 앱은 교육 센터의 것이며, 센터의 학생과 한국어를 연습하려는 사람이 사용합니다.

수집하는 정보
• 전화번호와 이름: 로그인을 위해, 그리고 센터 학생의 경우 계정을 학생 기록과 연결하기 위해.
• 한국어 수준과 인터페이스 언어: 문제와 시험, 메시지 언어를 고르기 위해.
• 프로필 사진(추가한 경우): 같은 반 학생과 센터 직원에게 보입니다.
• 게임, 테스트, 모의시험의 답과 결과: 점수, 코인, 순위표를 위해.
• 코인, 상점 주문, 공개 수업 예약, 바우처: 이 기능들이 작동하도록.
• 보내 주신 결제 영수증(사진 또는 PDF, 금액, 날짜, 메모): 직원이 카드 이체를 확인하도록. 카드 번호는 앱에 입력하지 않습니다.
• 기기의 푸시 토큰: 알림을 위해, Firebase Cloud Messaging을 통해.

학생이 추가로 보는 정보
출석, 시간표, 잔액, 청구 및 결제 내역은 센터의 자체 기록에서 가져옵니다. 앱은 연결된 학생에게 이를 보여 줄 뿐 수집하지 않습니다.

하지 않는 일
광고, 분석, 추적이 없습니다. 정보를 판매하거나 다른 회사와 공유하지 않습니다. 카메라와 사진 보관함은 프로필 사진이나 영수증을 고를 때만 열립니다. 앱은 연락처나 위치를 읽지 않습니다.

정보 보관 장소
정보는 암호화된 연결(HTTPS)로 전송되어 센터의 데이터베이스 서버에 보관됩니다. 센터 직원만 각자의 역할 범위 안에서 볼 수 있습니다.

계정 삭제
앱에서: 더보기 → 계정 삭제. 계정은 즉시 삭제됩니다: 로그인, 프로필과 사진, 알림, 게임 및 시험 결과, 공개 수업 예약. 센터는 수업과 결제에 관한 자체 기록을 보관하며, 이 기록은 더 이상 어떤 로그인과도 연결되지 않습니다. 앱 없이 삭제하려면 센터 관리자에게 문의하세요.

어린이
이 앱은 13세 이상의 학생을 위한 것입니다. 더 어린 학생의 부모님은 센터의 텔레그램 봇으로 메시지를 받습니다.

변경 및 문의
방침이 바뀌면 새 내용이 이곳과 앱에 표시됩니다. 문의 사항은 센터 관리자에게 연락하세요.$pp$)
where btrim(coalesce(privacy_policy ->> 'ko', '')) = '';
