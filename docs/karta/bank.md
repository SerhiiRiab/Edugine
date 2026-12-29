# Банк завдань карти (набори A і B — 60 завдань, набір C (C1) — 13, набір D (Topic Check) — 131)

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

## Урок «My English Map: Topic Check» (набір D) — вправи по порядку

Погоджено 2026-12-19. Завдання для кнопки «Перевірити» на карті: мінітест
на 3–5 завдань з однієї теми. В основний тест вони не входять (тест бере
лише завдання свого уроку). Хвиля 1: теми A2–B1+, по 4 на тему (G15 і G16
по 5: основний тест їх не перевіряє). Хвиля 2 (R1, G8, прогалини, C1) і хвиля 3 (ділова англійська L10, L11) — нижче;
C2 — після огляду.

### 1. Fill the Gap (П), 28
```
Can you close **the** window, please? It's cold in here. {D2 G15}
There are three **children** (child) in the garden. {D5 G15}
The pharmacy is **opposite** (навпроти) the bank, on the other side of the street. {D7 G16}
My birthday is **in** May. {D8 G16}
This is the café **where** we first met. {D12 G12}
My sister **works** (work) in a hospital. {D15 G1}
Yesterday I **bought** (buy) a new jacket. {D19 G2}
Have you finished your homework **yet** (ще)? {D23 G3}
We've lived here **for** ten years. {D25 G3}
I'm tired. I **have been running/'ve been running** (run) for an hour. {D27 G4}
By the time we arrived, the film **had started/'d started/had already started** (start). {D31 G5}
It was my first time in London. I **had never been/'d never been** (never / be) there before. {D34 G5}
I've saved some money. I **am going to buy/'m going to buy** (buy) a new laptop. {D35 G6}
We'll miss the bus **unless** (якщо не) we hurry. {D40 G7}
Our car is at the garage. We're **having/getting** it repaired. {D44 G9}
That **can't/cannot** (не може) be Anna. She's in Paris this week. {D48 G10}
"Please wait here." → She asked me **to wait** there. {D51 G11}
I'm interested in **learning** (learn) Spanish. {D55 G13}
It's **the most beautiful** (beautiful) city I've ever seen. {D59 G14}
I have to finish this report by Friday. That's the **deadline** (крайній термін). {D63 L1}
I sent my **CV/resume/résumé** (резюме) to five companies. {D66 L1}
The shoes were too small, so I took them back and got a **refund** (гроші назад). {D68 L2}
We have a **reservation/booking** (бронювання) for two nights under the name Kim. {D70 L2}
We **had** (have) a great time at the party last night. {D72 L3}
Can you **look after** (доглянути, 2 слова) my cat while I'm away? {D77 L4}
Thank you for the **invitation** (INVITE) to your wedding. {D79 L5}
I **disagree** (AGREE) with you. I think it's a bad idea. {D81 L5}
The flat is small. **However** (проте), it's in a great location. {D85 L6}
```

### 2. Correct the Mistake (П), 15
```
Can I have an information about the trip? | Can I have some information about the trip?/Can I have information about the trip? {D4 G15}
I'm not very good in maths. | I'm not very good at maths. {D10 G16}
She is late always. | She is always late. {D18 G1}
I didn't saw him at the party. | I didn't see him at the party. {D21 G2}
We have been owning this car since 2015. | We have owned this car since 2015./We've owned this car since 2015. {D29 G4}
When I will see him, I'll tell him. | When I see him, I'll tell him./When I see him, I will tell him. {D37 G6}
If you will come early, we can talk. | If you come early, we can talk. {D42 G7}
This cheese makes in France. | This cheese is made in France. {D45 G9}
You should to see a doctor. | You should see a doctor. {D49 G10}
He said me that he was busy. | He told me that he was busy./He told me he was busy./He said that he was busy./He said he was busy. {D54 G11}
My parents didn't let me to go out. | My parents didn't let me go out. {D57 G13}
This coffee is too much hot to drink. | This coffee is too hot to drink. {D62 G14}
We need to do a decision today. | We need to make a decision today. {D74 L3}
This music is too loud. Please turn down it. | This music is too loud. Please turn it down. {D76 L4}
In spite of it was cold, we went swimming. | In spite of the cold, we went swimming./Despite the cold, we went swimming./Although it was cold, we went swimming. {D84 L6}
```

### 3. Скласти речення (П), 1
```
Is this the person you spoke to?/Is this the person who you spoke to?/Is this the person that you spoke to? | which, at | прийменник у кінці речення {D13 G12}
```

### 4. Знайти помилку (В), 4
```
Last summer we go to the sea. | Last summer we went to the sea. {D20 G2}
Your hands are dirty. Have you been worked in the garden? | Your hands are dirty. Have you been working in the garden? {D30 G4}
When I arrived, everyone has already gone home. | When I arrived, everyone had already gone home. {D33 G5}
Do you mind to wait a few minutes? | Do you mind waiting a few minutes? {D58 G13}
```

### 5. Word Choice (В), 38
```
She's ___ engineer. | an | a, an, the {D1 G15}
We haven't got ___ milk. Can you buy some? | any | some, any, many {D3 G15}
The bank is ___ the café and the post office. | between | next, opposite, between {D6 G16}
The shop opens ___ 9 o'clock. | at | in, on, at {D9 G16}
That's the man ___ helped me when I fell. | who | which, who, where {D11 G12}
Kyiv, ___ is the capital of Ukraine, has many beautiful churches. | which | that, who, which {D14 G12}
___ your brother live in Kyiv? | Does | Is, Do, Does {D16 G1}
Shh! I ___ about what to say. | 'm thinking | think, 'm thinking, thinks {D17 G1}
When I was a child, I ___ climb trees every day. | used to | use to, used to, was used to {D22 G2}
I'm not hungry. I ___ had lunch. | 've already | 've already, 've yet, yet {D24 G3}
We ___ to Rome in 2019. | went | have gone, went, have been going {D26 G3}
She ___ for two hours, and she still hasn't finished. | has been cooking | has cooked, has been cooking, cooks {D28 G4}
She was angry because she ___ for an hour. | had been waiting | was waiting, had been waiting, has been waiting {D32 G5}
I'll call you as soon as I ___ home. | get | will get, get, am going to get {D36 G6}
I think Brazil ___ the match tomorrow. | will win | wins, will win, is winning {D38 G6}
Take an umbrella ___ it rains. | in case | unless, in case, if not {D39 G7}
If you heat water to 100°C, it ___. | boils | boils, would boil, boiled {D41 G7}
I ___ my hair cut yesterday. | had | did, had, made {D43 G9}
The first iPhone ___ in 2007. | was released | released, was released, has been released {D46 G9}
He's been working for 12 hours. He ___ be tired. | must | can't, must, mustn't {D47 G10}
___ I use your phone, please? | Could | Must, Could, Will {D50 G10}
The doctor told me ___ so much coffee. | not to drink | don't drink, not to drink, to not drinking {D52 G11}
She ___ to help me with my homework. It was very kind of her. | offered | suggested, offered, said {D53 G11}
I went to the shop ___ some bread. | to buy | for buy, to buy, for buying {D56 G13}
My new flat isn't ___ my old one. | as big as | as big than, so big than, as big as {D60 G14}
This hotel is ___ more expensive than that one, almost twice the price. | much | very, much, more {D61 G14}
In my job I'm responsible ___ the team's budget. | for | of, for, about {D64 L1}
Her ___ is £3,000 a month. | salary | salary, contract, interview {D65 L1}
There's water on the kitchen floor. I think the pipe has a ___. | leak | leak, rent, landlord {D67 L2}
The doctor gave me a ___ for some antibiotics. | prescription | receipt, prescription, appointment {D69 L2}
You look tired. Why don't you ___ a break? | take | do, make, take {D71 L3}
I was late because of the ___ traffic. | heavy | strong, heavy, big {D73 L3}
I get ___ well with my colleagues. | on | up, on, off {D75 L4}
We've run ___ of milk. Can you get some? | out | off, out, away {D78 L4}
I can't read this handwriting. It's ___. | impossible | unpossible, impossible, dispossible {D80 L5}
I was really ___ when I heard the news. | surprised | surprising, surprised, surprise {D82 L5}
___ the rain, we enjoyed the trip. | Despite | Although, Despite, However {D83 L6}
I missed the bus, ___ I was late for work. | so | because, so, although {D86 L6}
```

### Хвиля 2 (D87–D131, погоджено 2026-12-19)

Прогалини в уже покритих темах (вміння без жодного завдання; G3.2 пропущено:
у короткому завданні «результат зараз» майже завжди можна сказати й у Past
Simple), G8 і R1 (B1–B2) і всі вміння тем C1, які перевіряє тест (G17–G19,
L7, L8, R2). Додано через `test-append`, нічого наявного не змінено:
граматика й лексика — рядками в кінець вправ 1, 2 і 5, тексти з питаннями —
новими вправами в кінці уроку (текст перед своїми питаннями).

### 6. Fill the Gap (П), 14 — рядки в кінці вправи 1
```
I don't have a car. I wish I **had** (have) one. {D92 G8}
I didn't go to the party, and now I regret it. I wish I **had gone/'d gone** (go). {D96 G8}
In the UK everyone **has to/must** (зобов'язаний) wear a seat belt in a car. {D98 G10}
My grandmother is 80, but she **can** (вміє) still swim really well. {D101 G10}
First, **boil/cook** (зваріть) the pasta in salted water for ten minutes. {D104 L2}
Only after the meeting **did we realise/did we realize** (we / realise) how serious the problem was. {D105 G17}
She worked hard and **got promoted** (get / promote) after only a year. {D109 G18}
The thieves **are thought to have escaped/'re thought to have escaped** (think / escape) through a window. {D112 G18}
You can borrow my car **as long as/so long as/provided/provided that/providing** (за умови, що) you bring it back by six. {D114 G19}
We had plenty of time, so we **didn't need to/didn't have to** (не мусили) hurry. {D117 G19}
We need to **make/reach/take** (ухвалити) a decision about the budget by Friday. {D118 L7}
The report **raises** (порушує) serious concerns about safety. {D121 L7}
Staff **morale** (бойовий дух колективу) has been low since the job cuts. {D123 L8}
We make a profit on paper, but our **cash flow** (рух грошей) is a problem because clients pay late. {D125 L8}
```

### 7. Correct the Mistake (П), 6 — рядки в кінці вправи 2
```
If I would have known, I would have helped you. | If I had known, I would have helped you./If I'd known, I would have helped you./If I had known, I'd have helped you./If I'd known, I'd have helped you. {D94 G8}
My wallet was stolen by somebody on the bus. | My wallet was stolen on the bus. {D97 G9}
Let's to go to the cinema tonight. | Let's go to the cinema tonight. {D100 G10}
It was the price what made us choose them. | It was the price that made us choose them. {D107 G17}
It is reporting that the CEO will step down. | It is reported that the CEO will step down./It's reported that the CEO will step down. {D111 G18}
It's high time we start preparing for the audit. | It's high time we started preparing for the audit. {D115 G19}
```

### 8. Word Choice (В), 15 — рядки в кінці вправи 5
```
You failed the exam because you didn't study. You ___ harder. | should have studied | should study, should have studied, must study {D93 G8}
If I hadn't missed the flight, I ___ in Rome now. | would be | will be, would be, would have been {D95 G8}
Waiter: "___ something to drink?" | Would you like | Would you like, Do you like, Will you like {D99 G10}
She told me yesterday that her birthday ___ next Friday. | is | is, has been, had been {D102 G11}
Go straight on and ___ left at the traffic lights. | turn | turn, go past, cross {D103 L2}
I ___ appreciate your help, even if I don't always say it. | do | do, am, have {D106 G17}
Rarely ___ such a strong candidate. | have we seen | have we seen, we have seen, we saw {D108 G17}
The new plan ___ be working, though it's too early to be sure. | appears to | appears to, is certain to, refuses to {D110 G18}
I can't find my keys. I ___ them at the office, but I'm not sure. | might have left | might have left, must leave, should leave {D113 G19}
___ you have any questions, please contact our office. | Should | Should, Would, Had {D116 G19}
In a polite email: "I ___ whether you could send me the figures by Monday." | was wondering | was wondering, want to know, demand to know {D119 L7}
Before the meeting, let's make sure we're all ___ the same page. | on | on, in, at {D120 L7}
Our ___ has grown from 10% to 15% of the market. | market share | market share, cash flow, deliverable {D122 L8}
After three months of talks, we finally ___ the deal with the new client. | closed | closed, shut, ended {D124 L8}
The first ___ of the project is a working prototype by March. | milestone | milestone, bottleneck, revenue {D126 L8}
```

### 9. Content Block — текст R1 (нова вправа в кінці уроку)

Two years ago, Daniel Ortiz had a problem that many people have: his flat was full of things he almost never used. A drill he had used twice. A tent from one camping trip. A sewing machine that his aunt had given him. "I was paying for a bigger flat just to store things," he says.

One evening he read about a library of things in Berlin, a place where people borrow tools and equipment instead of books. He liked the idea so much that he decided to open one in his own town, Millford. He asked the town council for an empty room in the old post office, and to his surprise, they said yes.

At first, only a few neighbours came. Daniel put a sign in the window and started a group on social media. Slowly, people began to bring things they didn't need: ladders, projectors, board games, even a karaoke machine. Today the library has more than 600 items and 450 members. The most popular item is a carpet cleaner, which is often booked weeks ahead. Membership costs 20 pounds a year, and you can borrow up to three things at a time for one week.

Not everything has been easy. Some items come back broken, and in the first year the library almost closed because there was not enough money to pay for the room. A local bakery saved it by paying the rent for six months in exchange for an advert on the wall.

Daniel still works full-time as a nurse, so the library is open only on Tuesday evenings and Saturday mornings. Twelve volunteers help him. "People think it's about saving money," he says, "but for me the best part is meeting neighbours I had never spoken to before."

### 10. Читання R1 (нові вправи після тексту 9)
Word Choice (В):
```
The text is mainly about ___. | how one man started a place where people share things | how to save money on a bigger flat, how one man started a place where people share things, why libraries in Berlin are popular {D87 R1}
For Daniel, the most important thing about the library is ___. | meeting people in his neighbourhood | saving money, meeting people in his neighbourhood, having a hobby after work {D90 R1}
```
Fill the Gap (П):
```
Members can borrow up to **3/three** things at a time. {D88 R1}
The library is open on Tuesday evenings and **Saturday** mornings. {D91 R1}
```
Правда / неправда (В), одне завдання з двох тверджень:
```
"In exchange for an advert" means the bakery got something back for its help. | T {D89 R1}
"In exchange for an advert" means the bakery sold bread in the library. | F {D89 R1}
```

### 11. Content Block — текст R2, C1 (нова вправа після вправ 10)

Last autumn, Brightwell Logistics became one of the first firms in the region to try a four-day week. For six months, 140 office staff worked 32 hours instead of 40, for the same pay. The final report, published this week, is predictably upbeat. Sick days fell by a third, and in a staff survey 87% said they felt "more motivated". Productivity, the company insists, stayed "broadly the same".

"Broadly" is doing a lot of work in that sentence. The report's own appendix shows that customer response times grew from four hours to almost seven, and that the warehouse, whose staff were not included in the trial, took on much of the extra workload. Managers point out that customers did not complain, which is true, if only because, as one of them admitted, many had not noticed yet.

None of this means the trial failed. A happier, healthier office is worth something, and the firm's competitors, struggling to hire, will be watching closely. But a trial that leaves out the people who carry the heaviest load, and then measures success mainly by asking the others how they feel, has not yet answered the question it set out to answer. Brightwell plans to extend the scheme to the whole company next year. If it does, the warehouse figures will tell us far more than any survey.

### 12. Читання R2 (нові вправи після тексту 11)
Word Choice (В):
```
The text is mainly about ___. | the results of a company's four-day week trial and what they leave out | the results of a company's four-day week trial and what they leave out, why warehouse staff want a four-day week, how to write a good company report {D127 R2}
The author thinks the report is ___. | too positive, because it ignores important evidence | too positive, because it ignores important evidence, completely false and dishonest, fair and complete {D129 R2}
```
Fill the Gap (П):
```
The author's main point against the trial: it left out the **warehouse** staff, who took on much of the extra work. {D130 R2}
During the trial, customer response times grew to almost **7/seven** hours. {D131 R2}
```
Правда / неправда (В), одне завдання з двох тверджень:
```
"Many had not noticed yet" suggests that customers may still complain later. | T {D128 R2}
"'Broadly' is doing a lot of work in that sentence" suggests the word makes the claim more convincing. | F {D128 R2}
```


### Хвиля 3 (D132–D151, погоджено 2026-12-20): ділова англійська

Теми L10 (ділова лексика) і L11 (переговори) з міграції 128: по два
завдання на кожне вміння (одне учень пише, одне обирає). Додано через
`test-append` рядками в кінець вправ 1, 2 і 5; нічого наявного не змінено.

### 13. Fill the Gap (П), 9 — рядки в кінці вправи 1
```
Our new ad **campaign** (рекламна кампанія) will run on TV and social media for six weeks. {D132 L10}
The customer wasn't happy, so we offered her a 10% **discount** (знижку) on her next order. {D133 L10}
We spent more than we planned: the project is now 20% over **budget** (бюджет). {D134 L10}
Let's look at the **agenda** (порядок денний): we have four points to discuss today. {D135 L10}
The company had to **recall** (відкликати) 50,000 cars because of a problem with the brakes. {D136 L10}
They offered $50,000, we asked for $70,000, and then they made a **counteroffer** (зустрічну пропозицію) of $60,000. {D137 L11}
We can lower the price **as long as/so long as/provided/provided that/providing** (за умови, що) you order at least 500 units. {D138 L11}
I'm **afraid** (боюся) that won't work for us: the deadline is too short. {D139 L11}
So, to **sum** (підсумувати) up: you'll send the contract on Monday and we'll sign it by Friday. {D140 L11}
```

### 14. Correct the Mistake (П), 1 — рядок у кінці вправи 2
```
Can you give me a feedback on my report? | Can you give me feedback on my report?/Can you give me some feedback on my report? {D141 L10}
```

### 15. Word Choice (В), 10 — рядки в кінці вправи 5
```
Before we design the ad, we need to know our ___: who exactly will buy this product? | target audience | target audience, sales figures, launch date {D142 L10}
Thanks for the meeting. I'll ___ with an email and send you the price list. | follow up | follow up, catch up, make up {D143 L10}
Please pay the ___ within 30 days. | invoice | invoice, income, budget {D144 L10}
We are two weeks ___ schedule, so we need to work faster. | behind | behind, after, late {D145 L10}
After the scandal, the CEO made a public ___ and promised to fix the problem. | apology | apology, sorry, excuse {D146 L10}
Maria works hard and gets great results, so they decided to ___ her to team leader. | promote | promote, provide, prevent {D147 L10}
Neither side got everything it wanted, but we reached a ___ we could both accept. | compromise | compromise, deal-breaker, counteroffer {D148 L11}
We'll only sign the contract ___ you agree to a two-year deal. | if | if, unless, although {D149 L11}
Your price is too high. ___, we can't accept it at the moment. | Unfortunately | Unfortunately, Of course, Luckily {D150 L11}
We agree on the price and the dates. Let's put that in ___ so there are no misunderstandings. | writing | writing, written, write {D151 L11}
```

### Хвиля 4 (D152–D171, погоджено 2026-12-20): нові вузли лексики

Десять вузлів з міграції 130 (L2.9–L2.11, L3.6, L8.6–L8.11): по два
завдання на кожне вміння (одне учень пише, одне обирає). Додаються через
`test-append` рядками в кінець вправ 1 і 5; нічого наявного не змінено.

### 16. Fill the Gap (П), 10 — рядки в кінці вправи 1
```
These jeans are too small: they don't **fit** (не підходять за розміром) me. {D152 L2}
It's a horror film **set** (дія якого відбувається) in an old hotel in the mountains. {D153 L2}
The police are looking for a **witness** (свідка) who saw the robbery. {D154 L2}
The view from the top was **absolutely/totally/completely/utterly/really** (абсолютно) amazing! {D155 L3}
Sales **rose/increased/grew/jumped/soared/climbed/went up** (зросли) sharply in March and then fell in April. {D156 L8}
We fixed the symptoms, but we still haven't found the **root** (корінну) cause of the problem. {D157 L8}
After a long discussion, both sides finally found some common **ground** (спільну мову). {D158 L8}
The manager gave the contract to his own brother's company: a clear conflict of **interest** (інтересів). {D159 L8}
Before the experiment, we wrote down our **hypothesis** (гіпотезу): higher temperature would speed up the reaction. {D160 L8}
Every product is checked by our quality **control** (контролю якості) team before it leaves the factory. {D161 L8}
```

### 17. Word Choice (В), 10 — рядки в кінці вправи 5
```
That colour really ___ you. You should buy it! | suits | suits, fits, matches {D162 L2}
Don't tell me how it ends. No ___, please! | spoilers | spoilers, trailers, reviews {D163 L2}
Two men ___ the bank and escaped with €50,000. | robbed | robbed, stole, arrested {D164 L2}
The film was ___ terrifying: I couldn't sleep afterwards. | absolutely | absolutely, very, slightly {D165 L3}
The chart shows a ___ decline: sales went down a little every month. | steady | steady, sharp, sudden {D166 L8}
It's only a ___: it solves the problem for now, but we still need a real fix. | workaround | workaround, root cause, breakthrough {D167 L8}
A neutral person helped the two teams talk and reach an agreement. This is called ___. | mediation | mediation, escalation, delegation {D168 L8}
The company is reducing its carbon ___ by using only renewable energy. | footprint | footprint, print, trace {D169 L8}
The ___ of the study show that the new medicine works for 80% of patients. | findings | findings, hypotheses, samples {D170 L8}
In the lab, everyone must wear gloves, goggles and other ___. | protective equipment | protective equipment, quality control, compliance {D171 L8}
```

### Хвиля 5 (D172–D175, погоджено 2026-12-29): вузли BizConnect Pro

Два нові вузли L10.7 (A2) і L10.8 (B1) з міграції 161, по два завдання
на кожен (одне учень пише, одне обирає). Додаються через `test-append`
рядками в кінець вправ 1 і 5; нічого наявного не змінено.

### 18. Fill the Gap (П), 2 — рядки в кінці вправи 1
```
Our company's **headquarters/head office** (головний офіс) is in London, but we have offices in ten countries. {D172 L10}
Profits **fell/dropped/decreased/went down** (впали) by 10% last year, so we had to cut costs. {D173 L10}
```

### 19. Word Choice (В), 2 — рядки в кінці вправи 5
```
Google was ___ in 1998 by Larry Page and Sergey Brin. | founded | founded, invented, built {D174 L10}
Sales didn't go up or down: they ___ the same all year. | stayed | stayed, stopped, kept {D175 L10}
```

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
