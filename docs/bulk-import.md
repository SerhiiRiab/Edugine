# Імпорт завдань (bulk import)

Як швидко завантажити багато завдань у вправу. Один рядок = одне завдання.

> Кожен урок має коди карти (`G11.3` у полі **Map codes** редактора уроку,
> не в Tags) — див.
> `docs/lesson-codes.md`: нові уроки робимо одразу з кодами, старим дописуємо.

## Мітка завдання і кластера `{A7 G3}`

У кінці будь-якого рядка можна дописати мітку у фігурних дужках:

```
I **am/'m** from Kyiv. {A7 G3}
```

- перше слово — **код завдання** (`A7`), друге — **код кластера карти** (`G3`);
- учень мітку **не бачить**; у попередньому перегляді імпорту вона показана сірим;
- мітка потрібна для карти компетенцій: за нею система знає, яке вміння перевіряє завдання;
- працює в імпорті **Fill the Gap**, **Word Choice** і **Correct the Mistake**;
- при копіюванні уроку чи вправи коди копіюються разом із завданнями.

## Fill the Gap

**Новий спосіб — пропуск прямо в реченні:**

```
I **am/'m** from Kyiv. {A7 G3}
She **doesn't/does not** like coffee. {A12 G4}
I have lived here **for** five years. {B2 G5}
```

- слово чи фраза в `** **` стає пропуском;
- кілька правильних відповідей — через `/`: зараховується будь-яка;
- регістр і зайві пробіли не важать (`AM` = `am`);
- у реченні може бути кілька пропусків.

**Старі способи працюють як раніше:**
- вставити текст, виділити слово і натиснути **Make blank**;
- формат `речення з ___ | відповідь` (у загальному імпорті).

## Word Choice

```
She ___ to school every day. | goes | go, goes, went {A3 G2}
```

речення з `___` | правильна відповідь | варіанти для вибору, мітка в кінці.

## Correct the Mistake

```
She go to school every day. | She goes to school every day. {A9 G3}
```

речення з помилкою | правильне речення, мітка в кінці.

Якщо правильно можна виправити по-різному, варіанти пишуться через `/`:

```
I have seen this film last week. | I saw this film last week./I watched this film last week. {A8 G3}
```

## Sentence Builder

```
He isn't old enough to drive. {A2 G14}
He asked me where I lived. | did, live | He asked me: "Where do you live?" {A25 G11}
```

правильне речення (кілька варіантів через `/`) | зайві слова через кому |
підказка (необов'язково), мітка в кінці. Зайві слова й підказку можна
не писати (перший рядок). Роздільник — Pipe. Учень складає
речення з плиток, серед яких є зайві.

## Odd One Out

```
apple | banana | *carrot | cherry | why: carrot is a vegetable
make | *do | take | have | why: we say do homework, not make
```

3–6 слів, зайве позначено `*` | `why: …` — пояснення, учень бачить його
після відповіді (необов'язково). Роздільник — Pipe. Головне — «чому?»:
викладач питає учнів пояснити вибір.

## Word Formation

```
She was very ___ in her new job. | SUCCESS | successful
The ___ of the bridge took two years. | CONSTRUCT | construction
```

речення з `___` на місці пропуску | слово-основа | правильна форма (інші
через `/`). Правопис рахується, великі літери — ні.

## Rephrase

```
I haven't seen him for years. | LAST | The ___ him was years ago. | last time I saw
It isn't necessary to bring food. | HAVE | You ___ food. | don't have to bring/do not have to bring
```

перше речення | ключове слово (одне; учень має його використати, не
змінюючи) | друге речення з `___` | слова для пропуску (інші варіанти через
`/`; кожен має містити ключове слово). Скорочення зараховуються в обидва
боки (`don't` = `do not`). Додавайте всі розумні варіанти: інакше правильна
відповідь учня може не зарахуватися.

## Dialogue Path

```
scene: You arrive at the hotel late at night. | Receptionist: Good evening! How can I help? | *Hi, I have a booking under Kim. => Of course, one moment. | ~Room. Kim. => Er… do you have a booking? | Give me my key. => Excuse me? -> angry | tip: Greet them and give your name.
Receptionist: Here's your key. Room 12. | *Thank you! Is breakfast included? => Yes, from 7 to 10. | ~OK. => Good night.
end good | Welcome! | You get your room and breakfast info.
end ok | Checked in | You get the key, nothing more.
#angry end poor | A bad start | The receptionist calls the manager.
```

Один рядок — один крок розмови: (необов'язково) `scene:` — що відбувається |
`Хто: що каже` | 2–4 відповіді учня: `*` — найкраща, `~` — нормальна, без
позначки — погана; після відповіді `=> реакція` співрозмовника і `-> key` —
перейти до пізнішого рядка з `#key` (необов'язково) | `tip:` — чому найкраща
відповідь найкраща (показується після вибору). Фінали: `end good` / `end ok` /
`end poor` | назва | що сталося. Без переходу йде наступний крок; коли кроки
закінчились, фінал вибирає настрій (найкраща +20, нормальна +5, погана −20,
старт 50: ≥ 70 — good, ≥ 40 — ok). Переходи — лише вперед. Роздільник — Pipe.

## Case Study

```
case: The Late Launch | Brightway promised its biggest client a new app by 1 June. Testing shows serious bugs and the team is three weeks behind. | fact: Contract: €120,000 | fact: Penalty: €2,000 a week | role: You are the project team.
Understand the problem | What exactly went wrong? List two or three causes. | phrases: The main issue is…; It seems that… | tip: Push for causes, not blame.
Weigh the options | Compare: launch with bugs, delay, or launch part of the app. | phrases: On the one hand…; The risk is…
Decide | Choose one option and give two reasons. | phrases: We recommend…; The main reason is…
```

Перший рядок — кейс (один, першим): `case: Назва` | ситуація | `fact:` —
факти й цифри (скільки завгодно, до 8) | `role:` — хто учні в кейсі
(необов'язково). Далі один рядок — один етап (2–6, у тому порядку, як
відкриватиме викладач): назва | завдання | `phrases:` корисні фрази через `;` |
`tip:` — підказка лише для викладача (учні її не бачать). Без балів.
Роздільник — Pipe.

## Complete the Chat

```
Sam: Are you free tonight? / You: Yes, why? / Sam: Fancy a film? | *Sounds great! What time? | Yes, I fancy. | No, I am free tonight.
Sam: Thanks for your help! | write: You're welcome!/No problem!
```

переписка: повідомлення «Ім'я: текст» через ` / ` («You:» — попередні
репліки самого учня) | варіанти відповіді, правильний позначено `*`
(2–6) — або `write: відповідь` (інші правильні варіанти через `/`), тоді
учень пише відповідь сам. Роздільник — Pipe.

Учень бачить переписку як у месенджері й дає наступну репліку; вона
з'являється в чаті зеленою або червоною, після помилки показано кращу.
Для `write:` годяться короткі сталі відповіді (подяка, вибачення,
згода): довгу вільну відповідь автоматично не перевірити.

## Label It

```
fridge/refrigerator | 16, 45 | extra: spoon, table
window | 52, 30
sink | 51, 52
platform | new | 20, 70 | type
```

слово (інші правильні варіанти через `/`) | точка на картинці `x, y` — у
відсотках від лівого верхнього кута. Далі в будь-якому порядку,
необов'язково: `new` — з цього рядка починається нова картинка; `type` —
слова цієї картинки учні пишуть самі; `extra: слова, через кому` — зайві
слова в банку. Роздільник — Pipe.

Саму картинку завантажують у редакторі вправи (або через API
`PUT /api/lessons/<id>/image` з `item`). Там же точки ставлять кліком по
картинці й переносять кнопкою «Move». Учень бачить картинку з номерами;
номер, що блимає, треба назвати: вибрати слово з банку (слова картинки +
зайві) або написати. Великі літери не враховуються.

## Translate It

```
Я живу в Києві. | I live in Kyiv.
Я чекаю на тебе вже годину. | I've been waiting for you for an hour./I have been waiting for you for an hour. | extra: am, since
Де найближча аптека? | Where is the nearest pharmacy? | type | Present Simple, question
```

речення мовою учнів | англійською (інші правильні варіанти через `/`) |
далі в будь-якому порядку, необов'язково: `extra: слова, через кому` —
зайві плитки; `type` — учень пише речення сам, без плиток; будь-що інше —
примітка для викладача (учні її не бачать). Роздільник — Pipe.

Учень бачить речення своєю мовою і складає його англійською з плиток
(слова відповіді + зайві) або пише. Оцінюється як Listen & Type:
розділові знаки й великі літери не враховуються, скорочення зараховуються.
Речення зберігається як `source: { "uk": "…" }` — пізніше можна додати
`pl`, `de`… без міграції; учень побачить свою мову, інакше українську.

## Listen & Type

```
I've been waiting for ages.
Could you tell me where the station is? | tiles: does, it | man, polite, normal speed
See you on Monday. | tiles
Let's grab a coffee. | woman, friendly, a bit fast
```

фраза так, як її чути (інші правильні написання через `/`) | `tiles` —
скласти з плиток, `tiles: зайві, слова` — із зайвими плитками
(необов'язково) | примітка для того, хто записує: голос, тон, швидкість
(необов'язково; учні її не бачать). Роздільник — Pipe.

Запис додається окремо: кнопкою «Upload recording» у редакторі вправи
(MP3 / M4A до 3 МБ) або через API (`PUT /api/lessons/<id>/audio`, див.
`docs/lesson-import.md`). Без запису фразу на живому уроці читає викладач
(вона з'являється в нього зверху), а в домашньому й тесті її немає.
Розділові знаки й великі літери не враховуються, скорочення зараховуються
(`I've` = `I have`), а одна описка в довгій фразі (12+ символів) прощається.

## Listening Quiz

```
script: Assistant: Have you got the receipt? / Customer: No, I think I lost it. | What has the customer lost? | *the receipt | the bag | the card
What will the shop give instead? | a refund | *store credit | a discount
script: Announcer: The 9:15 train to Leeds will leave from platform 4. | Where is the train going? | *Leeds | London
```

запитання | варіанти, правильний позначено `*` (2–6). Рядок, з якого
починається новий запис, спершу має `script:` — що каже запис, репліки
через ` / ` («Ім'я: репліка»); наступні рядки — запитання до того самого
запису. Скрипт учні не бачать: він для голосів і для викладача (без запису
викладач читає його вголос на живому уроці). Роздільник — Pipe. Запис —
один на всі запитання: «Upload recording» у редакторі або API. Варіанти
учні бачать у перемішаному порядку.

## Listen & Choose

```
I'd like a coffee. | I like a coffee. | I liked a coffee.
fifteen | fifty | fourteen
Could you give me a hand? | *Sure, what do you need? | Yes, here is my hand. | No, I can't hear you.
```

фраза, яку чують | схожі варіанти (сама фраза — правильний). Або
позначте правильний варіант `*` — тоді фраза лише звучить, а варіанти —
значення чи відповіді (2–6). Роздільник — Pipe. Запис до кожної фрази;
фото — за бажанням (редактор або API). Без запису фразу читає викладач.

## Use the Word

```
these days | Tell your partner about something you're doing these days that you don't usually do.
milk | Ask your partner a question about milk with "How much" or "How many".
```

слово чи фраза | завдання з ним. Учень бачить слово й завдання одразу,
відповідає усно (напарнику чи викладачу) і тисне «Done». Без балів.
Для карток «слово → переклад / пояснення» лишається Word Cards.

## Listen & Match

```
fifteen
fifty
It's quarter past three. | 3:15
It's half past two. | 2:30
```

що каже запис | з чим його з'єднати (необов'язково; без цього — ті самі
слова). Один рядок — один запис, найкраще 3–8 у вправі. Роздільник — Pipe.
У домашньому й тесті учень з'єднує все на одному екрані (як Speed Match);
на живому уроці записи йдуть по одному, а вибір щоразу менший.

## Find the Mistake

Формат той самий, що в Correct the Mistake:

```
Usually I am taking the bus to work. | Usually I take the bus to work. {B2 G1}
```

Помилкою вважаються слова, яких немає у виправленому реченні (тут «am» і
«taking»): учень торкається будь-якого з них. Рядок, де виправлене речення
лише **додає** слово (`She going | She is going`), не приймається — для
пропущеного слова є Correct the Mistake.

Учень торкається слова з помилкою. Яке слово помилкове, система визначає сама,
порівнюючи два речення.

## Speed Match у тесті

```
promotion | підвищення на посаді {B25 L1}
```

слово | значення, мітка в кінці (роздільник Pipe). Кожна пара з міткою — окреме
завдання. Рядки без мітки — додаткові пари: вони показуються учню, але не
рахуються. У тесті учень з'єднує пари на одному екрані без таймера.

## True / False у тесті

```
"I finally look forward to Mondays" means she enjoys going to work now. | T {A30 R1}
"I finally look forward to Mondays" means she doesn't work at weekends. | F {A30 R1}
```

твердження | T або F, мітка в кінці. Кілька тверджень з **однаковою міткою** —
одне завдання для карти: воно зараховане, лише коли правильні всі.

## Тест для учнів

Будь-який урок можна зробити тестом, який учні проходять самі, без викладача.
Робить це лише адмін: у редакторі уроку є блок **Student test**.
Увімкніть перемикач, задайте адресу (наприклад `karta-diagnostyka`), і з'явиться
посилання для учнів: `https://edugine.app/test/karta-diagnostyka`.

- Урок при цьому **не стає публічним**: його не видно в бібліотеці, інші
  викладачі не можуть його скопіювати. Видимість (Private / Unlisted / Public)
  налаштовується окремо.
- Учень не бачить ні «правильно / неправильно», ні балів, ні правильних
  відповідей. Кожна відповідь одразу зберігається для карти.
- «Не знаю», «?» або порожня відповідь записуються як **пропуск**, а не як
  помилка.
- У тесті працюють Fill the Gap, Word Choice, Correct the Mistake, Sentence
  Builder, Find the Mistake, Speed Match, True / False і Content Block (текст). Текст, що стоїть не першим, лишається відкритим над питаннями після
  нього — так зручно робити читання. Інші вправи в тесті пропускаються.
- Регістр, зайві пробіли, крапка в кінці, різні апострофи й скорочення
  (don't = do not) на правильність не впливають.
