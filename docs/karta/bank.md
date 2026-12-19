# Банк завдань карти (набори A і B — 60 завдань, набір C (C1) — 13)

Погоджено 2026-12-13. Замінює окремі уроки «набір A» і «набір B»: адаптивний
тест (`adaptive.md`) бере завдання з одного банку. Коди завдань і вузли в
`nodes.csv` не змінювались.

**Позначка для карти:** В — вибір (впізнає), П — написав сам (вживає).

| Тип вправи (mechanic) | Позначка | Формат рядка імпорту |
|---|---|---|
| Fill the Gap (`fill_the_gap`) | П | `речення з **відповідь/варіант** (підказка) {КОД КЛАСТЕР}` |
| Correct the Mistake (`correct_the_mistake`) | П | `з помилкою \| виправлене/інший варіант {…}` |
| Скласти речення (`sentence_builder`) | П | `правильне речення/варіант \| зайві слова через кому \| підказка-умова {…}` |
| Word Choice (`word_choice`) | В | `речення з ___ \| правильна \| варіанти через кому {…}` |
| Знайти помилку (`find_the_mistake`) | В | `з помилкою \| виправлене {…}` — зараховується дотик до слова, яке відрізняється |
| З'єднати пари (`speed_match`) | В | `слово \| значення {…}` (роздільник Pipe); рядки без мітки — додаткові пари |
| Правда / неправда (`true_false`) | В | `твердження \| T або F {…}`; кілька тверджень з однією міткою = одне завдання, зараховане лише коли правильні всі |

У кожному кластері є і В, і П.

## Урок «My English Map» (тест карти; раніше «Карта: банк») — вправи по порядку

Поки немає адаптивного вибору (етап 4), урок проходиться весь по порядку, тож
посилання учням краще не давати до етапу 4.

### 1. Content Block — вступ

Тут немає оцінок і рівнів. Ми складаємо карту того, що ви вже вмієте, і покажемо
її одразу після тесту. Не знаєте відповіді — натисніть «Не знаю» або напишіть «?» і
йдіть далі. Перекладачем і словником не користуйтесь, бо тоді карта буде не ваша.

### 2. Fill the Gap (П), 29

```
Sorry, I can't talk now. I **'m driving/am driving** (drive). {A1 G1}
Our flight was **cancelled/canceled** because of the storm. (скасований) {A3 L2}
I **was cooking** (cook) dinner when the lights **went** (go) out. {A4 G2}
Look at those clouds! It **is going to rain/'s going to rain** (rain). {A5 G6}
I **have never been/'ve never been** (never / be) to Japan. {A7 G3}
I'm going to **apply** (подати заявку) for a new job next month. {A9 L1}
I really enjoy **cooking** (cook) for my friends. {A11 G13}
Please **take off** (зняти, 2 слова) your shoes before you come in. {A12 L4}
If I **had** (have) more time, I would learn to play the guitar. {A13 G7}
This bridge **was built** (build) in 1890. {A15 G9}
The film was really **boring** (BORE). I almost fell asleep. {A17 L5}
You look tired. **Have you been working** (you / work) all day? {A18 G4}
He **can't have taken/couldn't have taken** (take) your phone. He was with me all evening. {A21 G10}
When we got to the station, the train **had already left** (already / leave). {A22 G5}
If I **had known** (know) about the meeting, I would have come. {A26 G8}
I **used to play/played** (play) football a lot as a kid, but I don't now. {B3 G2}
She has worked here **since** 2019. {B5 G3}
I called my wife because I **had lost/'d lost** (lose) my keys. {B8 G5}
I **am seeing/am going to see** (see) the dentist at 4 tomorrow. It's booked. {B10 G6}
If it **rains** (rain) tomorrow, we'll stay at home. {B11 G7}
I didn't call you, and now I'm sorry. I wish I **had called/'d called** you. {B13 G8}
Someone took my bike. My bike **has been stolen/'s been stolen/was stolen** (steal). {B14 G9}
She isn't answering. She **might/may/could** (можливо) be in a meeting. {B16 G10}
"I'm tired," she said. → She said that she **was** tired. {B17 G11}
We decided **to leave** (leave) early. {B21 G13}
This phone is **cheaper** (cheap) than that one. {B23 G14}
Can you **do** me a favour? {B27 L3}
Thanks for your **helpful** (HELP) advice. {B29 L5}
I left early **so that** I could catch the train. {B30 L6}
```

(Скорочення на кшталт 'm, 're, n't, 've, 'll система розгортає сама, тож
«I'm» = «I am». 's і 'd не розгортаються, тому для них варіанти вписано окремо.)

### 3. Correct the Mistake (П), 4

```
I have seen this film last week. | I saw this film last week./I watched this film last week. {A8 G3}
The report will send to you tomorrow. | The report will be sent to you tomorrow. {A16 G9}
I have been knowing him for ten years. | I have known him for ten years. {B7 G4}
If I would be you, I would call her. | If I were you, I would call her./If I were you, I'd call her. {B12 G7}
```

### 4. Скласти речення (П), 3

```
He isn't old enough to drive. {A2 G14}
He asked me where I lived. | did, live | Report the question: He asked me: "Where do you live?" {A25 G11}
This is the book I told you about./This is the book that I told you about. | it, that {B19 G12}
```

### 5. Знайти помилку (В), 3

```
Usually I am taking the bus to work. | Usually I take the bus to work. {B2 G1}
She told that she would be late. | She said that she would be late. {B18 G11}
My brother, that lives in Kyiv, is a doctor. | My brother, who lives in Kyiv, is a doctor. {B20 G12}
```

### 6. Word Choice (В), 15

```
Everyone can ___ a mistake. | make | do, make, take {A6 L3}
The man ___ car was stolen called the police. | whose | who, which, whose {A10 G12}
What would you do if you ___ the lottery? | won | win, won, will win {A14 G7}
I ___ three reports this morning. | have written | have been writing, have written {A19 G4}
You ___ wear a suit. The dress code is casual. | don't have to | mustn't, don't have to, can't {A20 G10}
She was nervous because she ___ on a plane before. | had never flown | never flew, had never flown, has never flown {A23 G5}
___ it was raining, we went for a walk. | Although | Despite, Although, However {A24 L6}
If she had taken the job, she ___ in London now. | would live | would live, would have lived, will live {A27 G8}
This coffee ___ amazing. | smells | is smelling, smells, smell {B1 G1}
Where ___ on holiday last year? | did you go | did you go, have you gone, were you go {B4 G2}
___ sushi? | Have you ever tried | Did you ever try, Have you ever tried, Have you ever try {B6 G3}
The phone is ringing. OK, I ___ answer it. | 'll | 'll, 'm going to, 'm answering {B9 G6}
English ___ in many countries. | is spoken | speaks, is spoken, is speaking {B15 G9}
On the way home I stopped ___ some bread. | to buy | buying, to buy {B22 G13}
There isn't ___ milk left. | much | many, much, a few {B24 G14}
```

### 7. З'єднати пари (В), 3 + 2 додаткові

```
promotion | підвищення на посаді {B25 L1}
the bill | рахунок у кафе {B26 L2}
run out of | закінчитися (про запас) {B28 L4}
a receipt | чек у магазині
a deadline | крайній термін
```

### 8. Content Block — текст

Marta worked as an accountant at a bank for eight years. The job was stable, but
she felt bored most of the time. Two years ago she started an evening course in
web design. After the first month she nearly gave up because it was harder than
she had expected. Now she works for a small design agency. She earns a bit less
than before, but she has no regrets. "I finally look forward to Mondays," she
says.

### 9. Читання

Word Choice (В):
```
The main idea: Marta ___. | changed her career and is happy with it | lost her job at the bank, changed her career and is happy with it, earns more in web design {A28 R1}
```

Fill the Gap (П):
```
Marta worked at the bank for **8/eight** years. {A29 R1}
```

Правда / неправда (В), одне завдання з двох тверджень:
```
"I finally look forward to Mondays" means she enjoys going to work now. | T {A30 R1}
"I finally look forward to Mondays" means she doesn't work at weekends. | F {A30 R1}
```

### 10. Набір C (рівень C1), Fill the Gap (П), 5 — рядки в кінці вправи 2

Четверта частина тесту (блок `advanced`, міграція 119): її дає лише тим, хто
знає більшість верхнього блоку (`upper_gate_min_ratio` = 0.6, тобто 3 з 5
тем). Чернетка Claude, її має переглянути викладач рівня C1.

```
Not only **did she finish** (she / finish) the report, but she also checked all the figures. {C1 G17}
The company **is believed to have lost/'s believed to have lost** (believe / lose) millions last year. {C3 G18}
**Had I known** (I / know) about the delay, I would have taken an earlier train. {C5 G19}
We have to **meet/make** (встигнути до) the deadline, or the client will cancel the order. {C7 L7}
Our **revenue/turnover** (виручка) grew by 12%, but costs grew even faster, so profit fell. {C9 L8}
```

### 11. Набір C, Word Choice (В), 5 — рядки в кінці вправи 6

```
___ we need is more time, not more money. | What | What, That, Which {C2 G17}
It ___ that the director will resign next month. | is expected | is expected, expects, is expecting {C4 G18}
You ___ a taxi. I could have given you a lift. | needn't have taken | needn't have taken, mustn't have taken, couldn't have taken {C6 G19}
In a formal letter: "We would like to ___ a refund." | request | request, grab, get hold of {C8 L7}
The project is late: the approval process is a real ___. | bottleneck | bottleneck, milestone, deliverable {C10 L8}
```

### 12. Набір C, Content Block — текст C1 (нова вправа в кінці уроку, після вправ читання 9)

Every few years our company announces a "bold new vision", and every few
years the vision looks remarkably like the previous one. This spring's version
promises to make us "leaner, faster and closer to the customer". Few would
argue with that. The difficulty lies elsewhere. The plan asks every department
to cut costs by 15% while launching two new products, and it does so without
explaining where the extra hours are supposed to come from. Supporters point
out that our competitors have managed similar changes. That is true, but they
hired new staff first; we are being asked to do the opposite. None of this
means the plan should be abandoned. It does mean that management might want to
talk to the people who will actually carry it out before the next glossy
presentation.

### 13. Набір C, читання C1 (три нові вправи після тексту 12)

Word Choice (В):
```
The author's attitude to the plan is ___. | sceptical but not completely against it | sceptical but not completely against it, enthusiastic and fully supportive, angry and totally against it {C11 R2}
```

Fill the Gap (П):
```
Supporters say competitors made similar changes. The author answers that those competitors **hired/employed/recruited** new staff first. {C12 R2}
```

Правда / неправда (В), одне завдання з двох тверджень:
```
"Looks remarkably like the previous one" suggests the new vision is not really new. | T {C13 R2}
"Before the next glossy presentation" suggests the author is impressed by management's presentations. | F {C13 R2}
```

Набір C додається в тест через API без зміни наявного: `POST /api/lessons/<id>/test-append` (120, `docs/lesson-import.md`).

Текст має стояти **після** вправ читання 9 і перед питаннями 13: тест
показує над питанням найближчий текст, що стоїть перед ним. Тому граматика й
лексика набору C — у вправах 2 і 6, а не в кінці уроку (інакше над ними
висів би текст).

## Що змінилось проти вихідних наборів

| Завдання | Було | Стало |
|---|---|---|
| A2 G14 | Correct the Mistake | Скласти речення |
| A25 G11 | Fill the Gap | Скласти речення (з умовою і зайвими did, live) |
| B19 G12 | Fill the Gap | Скласти речення (зайве it) |
| B2 G1, B18 G11, B20 G12 | Correct the Mistake | Знайти помилку |
| B25 L1, B26 L2, B28 L4 | Word Choice | З'єднати пари |
| A30 R1 | Word Choice | Правда / неправда, 2 твердження |
| A9 | — | підказка «(подати заявку)» |
| A12 | — | підказка «(зняти, 2 слова)» |
| A8 | — | зараховується й «I watched…» |
| B16 | — | підказка «(можливо)»: must теж підходить |
| B6 | 2 пропуски | 1 пропуск з цілими варіантами |
| B3 | — | зараховується й «played» |
