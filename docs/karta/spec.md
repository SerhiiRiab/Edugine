# Карта компетенцій — специфікація

Джерело: канал #start-up (передано з іншого чату 2026-12-13). Частина 2 —
`nodes.csv` (141 вузол, з 116) і `node_edges.csv` (108 стрілок) у цій же папці.

> **Оновлено 2026-12-13:** робочий банк завдань з типами вправ — `bank.md`,
> адаптивний порядок — `adaptive.md`. Накладання рівня CEFR (після
> пілоту) — `plan-cefr-overlay.md`; розширення карти до C1 / C2 —
> `plan-levels-c1-c2.md`; вправи оновлюють карту, уміння ведуть до уроків,
> коди для A1–C2 і Business English — `plan-learning-loop.md`. Нижче — вихідна специфікація з каналу
> #start-up (з погодженими правками A9, A12, A8 і вступу).

## Урок «Карта: діагностика» (bulk-import, набір A)

Мітка `{A7 G3}` = item_code, cluster_code. Кілька правильних відповідей через
`/` усередині `** **` (відповідь стоїть прямо в реченні). Word Choice:
`правильна | варіанти`. Correct the Mistake: `з помилкою | виправлене`. Кілька
пропусків у Fill the Gap лише коли всі з одного кластера (A4).

1. Content Block: «Тут немає оцінок і рівнів. Ми складаємо карту того, що ви
   вже вмієте, і покажемо її одразу після тесту. Не знаєте відповіді —
   натисніть «Не знаю» або напишіть «?» і йдіть далі. Перекладачем і словником не користуйтесь, бо тоді
   карта буде не ваша.»

2. Fill the Gap, 16:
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
He asked me: "Where do you live?" He asked me where **I lived**. {A25 G11}
If I **had known** (know) about the meeting, I would have come. {A26 G8}
```

3. Correct the Mistake, 3:
```
He isn't enough old to drive. | He isn't old enough to drive. {A2 G14}
I have seen this film last week. | I saw this film last week./I watched this film last week. {A8 G3}
The report will send to you tomorrow. | The report will be sent to you tomorrow. {A16 G9}
```

4. Word Choice, 8:
```
Everyone can ___ a mistake. | make | do, make, take {A6 L3}
The man ___ car was stolen called the police. | whose | who, which, whose {A10 G12}
What would you do if you ___ the lottery? | won | win, won, will win {A14 G7}
I ___ three reports this morning. | have written | have been writing, have written {A19 G4}
You ___ wear a suit. The dress code is casual. | don't have to | mustn't, don't have to, can't {A20 G10}
She was nervous because she ___ on a plane before. | had never flown | never flew, had never flown, has never flown {A23 G5}
___ it was raining, we went for a walk. | Although | Despite, Although, However {A24 L6}
If she had taken the job, she ___ in London now. | would live | would live, would have lived, will live {A27 G8}
```

5. Content Block (текст): Marta worked as an accountant at a bank for eight
   years. The job was stable, but she felt bored most of the time. Two years ago
   she started an evening course in web design. After the first month she
   nearly gave up because it was harder than she had expected. Now she works for
   a small design agency. She earns a bit less than before, but she has no
   regrets. "I finally look forward to Mondays," she says.

6. Читання, 3:
```
The main idea: Marta ___. | changed her career and is happy with it | lost her job at the bank, changed her career and is happy with it, earns more in web design {A28 R1}
"I finally look forward to Mondays" means that she ___. | likes her new job | likes her new job, works only on Mondays, doesn't like weekends {A30 R1}
Marta worked at the bank for **8/eight** years. {A29 R1}
```

Типи для карти: Fill the Gap = **П** (написати), Word Choice = **В** (вибір),
Correct the Mistake = **Виправ**.

### Правки до вихідної специфікації (2026-12-13, погоджено)

- Вступ: «напишіть "?"» → «натисніть «Не знаю» або напишіть «?»», бо у Word Choice
  «?» не напишеш.
- A9: додано підказку «(подати заявку)», бо «look for a new job» теж правильне.
- A12: додано підказку «(зняти, 2 слова)», бо «remove» теж правильне, а L4
  перевіряє фразові дієслова.
- A8: зараховується й «I watched this film last week.».

## Набір B (окремий урок «Карта: уточнення», пізніше)

| Код | Кластер | Тип | Завдання | Відповідь |
|---|---|---|---|---|
| B1 | G1 | В | This coffee ___ amazing. a) is smelling b) smells c) smell | b |
| B2 | G1 | Виправ | Usually I am taking the bus to work. | take |
| B3 | G2 | П | I ___ (play) football a lot as a kid, but I don't now. | used to play |
| B4 | G2 | В | Where ___ on holiday last year? a) did you go b) have you gone c) were you go | a |
| B5 | G3 | П | She has worked here ___ 2019. | since |
| B6 | G3 | В | ___ you ever ___ sushi? a) Did / try b) Have / tried c) Have / try | b |
| B7 | G4 | Виправ | I have been knowing him for ten years. | have known |
| B8 | G5 | П | I called my wife because I ___ (lose) my keys. | had lost |
| B9 | G6 | В | The phone is ringing. OK, I ___ answer it. a) 'll b) 'm going to c) 'm answering | a |
| B10 | G6 | П | I ___ (see) the dentist at 4 tomorrow. It's booked. | am seeing / am going to see |
| B11 | G7 | П | If it ___ (rain) tomorrow, we'll stay at home. | rains |
| B12 | G7 | Виправ | If I would be you, I would call her. | If I were you |
| B13 | G8 | П | I didn't call you, and now I'm sorry. I wish I ___ you. | had called |
| B14 | G9 | П | Someone took my bike. My bike ___ (steal). | has been stolen / was stolen |
| B15 | G9 | В | English ___ in many countries. a) speaks b) is spoken c) is speaking | b |
| B16 | G10 | П | She isn't answering. She ___ be in a meeting. | might / may / could |
| B17 | G11 | П | "I'm tired," she said. → She said that she ___ tired. | was |
| B18 | G11 | Виправ | She told that she would be late. | said (або told me) |
| B19 | G12 | П | This is the book ___ I told you about. | that / which / нічого |
| B20 | G12 | Виправ | My brother, that lives in Kyiv, is a doctor. | who |
| B21 | G13 | П | We decided ___ (leave) early. | to leave |
| B22 | G13 | В | On the way home I stopped ___ some bread. a) buying b) to buy | b |
| B23 | G14 | П | This phone is ___ (cheap) than that one. | cheaper |
| B24 | G14 | В | There isn't ___ milk left. a) many b) much c) a few | b |
| B25 | L1 | В | She worked hard and got a ___. Now she's a team lead. a) promotion b) salary c) shift | a |
| B26 | L2 | В | Could I have the ___, please? We'd like to pay. a) bill b) menu c) tip | a |
| B27 | L3 | П | Can you ___ me a favour? | do |
| B28 | L4 | В | We've ___ milk. Can you buy some? a) run out of b) run into c) run over | a |
| B29 | L5 | П | Thanks for your ___ (HELP) advice. | helpful |
| B30 | L6 | П | I left early ___ ___ I could catch the train. | so that |

## Кластери

**Жорстка стрілка (firm):** знає кластер → знає і жорсткого попередника.
**М'яка (soft):** лише порядок кроків.

Кластери C1–C2 (G17–G20, L7–L9, R2–R3, F7–F10, W1; міграція 118) — у
таблиці `CLUSTERS` у `scripts/gen-karta-seed.mjs`; вузли — у `nodes.csv`.
Завдань у тесті для них ще немає. W — нова гілка «Письмо», оцінює викладач.

| code | name | level | firm_after | soft_after | перевірка |
|---|---|---|---|---|---|
| G1 | Теперішні часи: Simple / Continuous, дієслова стану | A2–B1 | — | — | тест |
| G2 | Минуле: Past Simple / Continuous, used to | B1 | — | G1 | тест |
| G3 | Present Perfect: досвід, результат, for / since | B1 | — | G2 | тест |
| G4 | Present Perfect Continuous проти Simple | B1–B2 | G3 | — | тест |
| G5 | Past Perfect | B1–B2 | G2 | G3 | тест |
| G6 | Майбутнє: will / going to / Present Continuous | B1 | — | G1 | тест |
| G7 | Умовні 1 і 2 типу | B1 | G2 | G1 | тест |
| G8 | Умовні 3 типу, змішані, wish | B2 | G7, G5 | — | тест |
| G9 | Пасив | B1–B2 | G2 | G3 | тест |
| G10 | Модальні: обов'язок, можливість, припущення | A2–B2 | — | G3 | тест |
| G11 | Непряма мова | B1–B2 | G2 | G5 | тест |
| G12 | Відносні: who / which / that / whose | B1–B2 | — | — | тест |
| G13 | Герундій та інфінітив | B1–B2 | — | — | тест |
| G14 | Порівняння і кількість | A2–B1 | — | — | тест |
| G15 | Іменники: артиклі, злічувані, some / any (116) | A2 | — | — | уроки (у тесті поки нема) |
| G16 | Прийменники місця й часу (116) | A2 | — | — | уроки (у тесті поки нема) |
| L1 | Робота і кар'єра | B1 | — | — | тест |
| L2 | Побут, подорожі, послуги | A2–B1 | — | — | тест |
| L3 | Колокації make / do / take / have | B1 | — | — | тест |
| L4 | Фразові дієслова побуту | B1 | — | — | тест |
| L5 | Словотвір | B1–B2 | — | — | тест |
| L6 | Зв'язки: although, despite, however, so that | B1–B2 | — | — | тест |
| F1 | Розповісти про досвід і події | B1 | — | G2, G3 | говоріння |
| F2 | Думка, згода, заперечення | B1 | — | — | говоріння |
| F3 | Порівняти варіанти й обрати | B1 | — | G14 | говоріння |
| F4 | Пояснити проблему, поскаржитися, попросити | B1–B2 | — | G10 | говоріння |
| F5 | Гіпотетичне | B1–B2 | G7 | G8 | говоріння |
| F6 | Підтримати розмову: реакції, перепитування (116) | A2 | — | — | говоріння |
| R1 | Читання: суть, деталь, висновок | B1 | — | — | тест |

## Правила станів

Відповідь: правильно / неправильно / пропуск («?» чи порожньо). У П і Виправ
дрібна орфографія не рахується, якщо форма правильна.

- **Знає:** усі відповіді кластера правильні, серед них є П або Виправ. Одне
  правильне П → «знає (попередньо)».
- **Пасивно:** вибір правильний, а П або Виправ того ж кластера неправильні. Або
  лише одне В, правильне → «пасивно (попередньо)».
- **Межа:** кластер не знає або змішаний результат, а всі жорсткі попередники
  знає. М'які не впливають.
- **Туман:** пропуски, або неправильно і хоч один жорсткий попередник теж не
  знає. Також усе, що тест не перевіряв: аудіювання, F1–F5 до уроку.
- **Згасає:** лише на повторному тесті — було «знає», тепер неправильно.

Висновки лише по жорстких стрілках: кластер знає → жорсткі попередники теж
знає, навіть з помилкою; таку суперечність записуємо.

Винятки: G10 — змішаний результат A20/A21 не суперечність. G11 — помилка лише в
A25 дає «межа», не «туман».

### Вузли

141 вузол у 29 кластерах (116 додала 15 вузлів A2, кластери G15, G16, F6), стан кластера рахується з вузлів. Правильне завдання →
вузол знає, неправильне → межа. Вузол без завдання = «знає», якщо учень знає
вузол, який жорстко від нього залежить; інакше туман. `evidence` у `nodes.csv`:
номери завдань A/B через `;` або `speaking:N`. 108 стрілок між вузлами (47
жорстких). Неправильні дієслова = G2.2, від нього жорстко залежать G5.1 і G9.1.
G10 = 7 вузлів, A20 і A21 перевіряють різні вузли.

## Три наступні кроки

Кластери на межі з усіма жорсткими попередниками «знає». Порядок: мета учня
(робота, переїзд, екзамен) → ті, де й м'які попередники знає → ті, від яких
залежить найбільше кластерів. Кожен крок як уміння: «розповідати про свій досвід
(Present Perfect)».

## Урок (етап 6)

F1–F5: ✅ знає, ⚠️ межа, ❌ туман. «Знає» за тестом, але ⚠️/❌ у мовленні →
«пасивно». «Пасивно»/«межа», але ✅ у мовленні → «знає». Мовлення важить більше.

Набір B надсилати пізніше: до 10 завдань — суперечності, кластер з одним
правильним В (дати П того ж кластера), змішані межі, лексика з помилкою.
