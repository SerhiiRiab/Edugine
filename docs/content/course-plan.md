# План курсів: BizConnect Pro A2–C1, General B2 і C1

Рішення Сергія 28.12.2026. Курси переносимо в Edugine з адаптацією та
покращеннями. Пишемо їх через API, урок за уроком, як B1.

## Що є зараз (28.12)

| Програма | Рівень | Уроків | Стан |
|---|---|---|---|
| Life Happens in English (A2) | A2 | 30 | є |
| Life Happens in English: B1 | B1 | 47 | є |
| **BizConnect Pro: C1** (була «Business Upper Intermediate. С1», перейменована 28.12) | C1 | 29 | є |
| English for Science & Industry. С1 | C1 | 9 | є |
| — | B2 | 33 окремі уроки, з них ~20 бізнес, ~10 загальних | без програми |

## 1. BizConnect Pro: A2 / B1 / B2 (бізнес-лінійка)

**Джерело.** Курси платформи EnGlobal Academy. Їх вивантажено з її Supabase
28.12 у JSON на Диску, папка «EnGlobal Academy export». Таблиці courses,
course_modules, course_lessons, lesson_blocks, lesson_exercises і scenario_*.

| Нова назва | Була | Рівень | Обсяг |
|---|---|---|---|
| BizConnect Pro: A2 | BizConnect Pro. Basic (Pre-Intermediate) | A2+ | 15 модулів × 3 = 45 уроків |
| BizConnect Pro: B1 | BizConnect Pro. Practical skills (Intermediate) | B1 | 12 модулів × 4 ≈ 49 уроків |
| BizConnect Pro: B2 | BizConnect Pro. Empowering Business (Upper-Int) | B2 | 16 модулів × 2 = 32 уроки + 2 тести |
| BizConnect Pro: C1 | наша програма | C1 | 29 уроків, уже є |

Стара назва курсу лишається коротким рядком в описі програми.

**Як переносимо** (один урок Академії = один урок Edugine):

- **Вправи на наші механіки:**

  | Академія | Edugine |
  |---|---|
  | matching | Speed Match |
  | drag_to_text | Word Bank |
  | inline_dropdown | Word Choice |
  | fill_in_blanks | Fill the Gap |
  | categorization | Sorting |
  | quiz | Multiple Choice |
  | correct_the_mistakes | Correct the Mistake |
  | word_order | Sentence Builder |
  | ordering (картки з завданнями) | Use the Word / Talk Time |
  | text, table, tabbed_text, image | Reading |
  | video (YouTube, 152 шт.) | Video (посилання як є) |
  | scenario_path | Roleplay Quest |

- **Покращення в кожному уроці:**
  - виправляємо опечатки й помилки в ключах;
  - замінюємо стереотипи про нації;
  - ролі робимо гендерно нейтральними;
  - граматику з картинок переносимо в текст.
- **Як у B1:** коди карти на урок і на кожну вправу (L10 бізнес-лексика,
  L11 переговори, F11 бізнес-розмова, W2 листи + граматика рівня), слова
  уроку з перекладом і озвученням, фрази, student_pitch, домашнє, урок у
  програму.
- **Відео YouTube** Claude не переглядає. Вправи до відео переносимо з
  ключами Академії; де діалог є текстом, можна переозвучити ElevenLabs.
- **Наші бізнес-уроки B2** (~20) розкладаємо по модулях BizConnect Pro: B2,
  щоб теми не повторювались.

**Порядок** (змінено 29.12, рішення Сергія: від A2 вгору, кожен рівень
спирається на попередній; наскрізної компанії немає, у кожному уроці свої
компанії й сфери):
1. План A2 — `bizconnect-a2-program.md` (модулі, уроки, коди, зв'язок
   з B1 / B2). Сергій погоджує.
2. Пілот — A2, модуль 1 «Companies» (3 уроки). Сергій дивиться.
3. Після «так» — решта A2, потім план і уроки B1, потім B2.
4. Тести Академії B2 (Test 1, Test 2) — окремими уроками-повтореннями.

## 2. General B2 (на основі Fusion Upper + наші уроки)

**Джерело:**
- Диск, «Englobal (школа) / Fusion / Upper»: 10 юнітів, Teacher's book
  Units 1–8, аудіо;
- SpeakFusion Upper-Int в Академії: 11 уроків, чернетка.

- Близько 40 уроків у модулях. До них увійдуть ~10 наших загальних уроків
  B2 (Moral Dilemmas, The Dilemma Room, The Influencer Who Lied, Mars
  Colony Debate, Would You Survive?, The Comeback Story, Will AI Replace
  Teachers?, Filing a Police Report, Humanitarian Mission, How Things Are
  Made, Conditionals B2).
- З Fusion беремо теми, speaking-картки, дебатні твердження, аудіо.
  Виправляємо помилки: у Unit 1 переплутані subject / object questions,
  невірні ключі, переклади. Тексти пишемо природніше. Граматику піднімаємо
  до справжнього B2 (narrative tenses, passive reporting, wish / regret,
  mixed conditionals, future perfect / continuous), а не повторення часів.
- Спершу план програми (модулі, уроки, вузли карти) на погодження, як
  `b1-program.md`.

## 3. General C1 (у стилі Fusion)

- У Fusion C1 немає. Пишемо з нуля в тому ж форматі: warm-up → лексика →
  аудіо / читання → граматика → говоріння → sum-up. Додаємо наші
  симуляції.
- Вузли карти C1:
  - G17 — емфаза: інверсія, cleft;
  - G18 — безособовий пасив, hedging;
  - G19 — past modals, складні умовні;
  - L7 — регістр, колокації;
  - R2 — читання C1;
  - F7–F10 — говоріння.
- **Нові вузли (на погодження, Claude сам не додає):** лексика C1 на карті
  зараз бізнесова (L8). Для загального C1 збираємо прогалини — медіа,
  суспільство, наука, культура, ідіоми — і пропонуємо разом зі списком
  уроків, що на них спиратимуться.
- Спершу план програми на погодження.

## Порядок робіт

1. BizConnect Pro: B2 — пілот Meetings → решта B2.
2. План General B2 → уроки.
3. BizConnect Pro: B1 → A2.
4. План General C1 + нові вузли → уроки.

Порядок може змінити Сергій.
