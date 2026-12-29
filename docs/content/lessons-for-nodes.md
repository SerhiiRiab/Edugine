# Уроки під усі вузли карти

Рішення Сергія (19.12.2026): **під кожен вузол карти має бути хоча б один
урок.** Це пункт **К5** у `docs/plan-improvements.md`.

## Як рахуємо

Вузол покритий, якщо в полі **Map codes** якогось уроку стоїть код цього
вузла (`G12.1`) або код усієї його теми (`G12`). Перераховано через API
26.12.2026 (168 уроків школи без домашніх, копій і тестів; карта тепер має
229 вузлів — 130 додала лексику й бізнес):

| Рівень | Вузлів | Є урок | Бракує |
|---|---|---|---|
| A2 | 26 | 25 | 1 |
| B1 | 72 | 68 | 4 |
| B1+ | 37 | 31 | 6 |
| B2 | 30 | 23 | 7 |
| C1 | 49 | 42 | 7 |
| C2 | 15 | 0 | 15 |
| **Разом** | **229** | **189** | **40** |

26.12 закрито уроками програми B1 (9–25): G6.2, G6.6, G12.1, G12.3,
G14.3, L5.3, L3.1–L3.4, L6.4, G2.5, G4.2, G4.3, L6.1, L6.3. Коди домашніх (наприклад, L5.2 у домашньому до уроку 16) у
покриття не йдуть: рахуються лише Map codes самих уроків.

Цілком без уроків: G17 (наголос та інверсія, C1) і весь C2 (G20, L9, R3, F10).

## Як закриваємо

- Новий урок будуємо від вузлів цього списку (правило «спершу карта, потім
  тема» з `CLAUDE.md`). Один урок може закрити кілька сусідніх вузлів.
- Де в колонці «Урок» стоїть номер, вузол уже запланований у програмі
  B1 (`b1-program.md`): досить зробити цей урок. Таких вузлів 21.
- Решту закриваємо новими уроками. Черга: B1 → B1+ → B2 → C1 → A2 → C2.
  C2 почнемо після того, як методист перегляне вузли C1–C2.
- Коли урок з кодами збережено на сайті, ставимо ✅ і назву уроку. Claude
  перераховує покриття через API (`GET /api/lessons/<id>` → `map_codes`) і
  оновлює цей файл.

## Вузли без уроку

### A2 — 1

| Вузол | Уміння | Урок | Стан |
|---|---|---|---|
| G7.6 | Говорити про загальні закономірності: if you heat ice, it melts |  | ⬜ |

### B1 — 17

| Вузол | Уміння | Урок | Стан |
|---|---|---|---|
| G2.5 | Говорити про минулі звички: used to | Too Old for This Job? Ageism at Work | ✅ |
| G6.2 | Вирішувати в момент мовлення, обіцяти, пропонувати: will | Career Pivot: Your Next Move in an AI World | ✅ |
| G7.4 | Радити через If I were you | If I Were You…: Giving Advice on Big Career Decisions | ✅ |
| G12.1 | Пояснювати, про кого чи що мова: who, which, that | App Wars: Pitch the App of the Future | ✅ |
| G12.2 | Вживати whose |  | ⬜ |
| G14.3 | Говорити про надмір і достатність: too, enough | Midway Quest: The Weekend Festival Challenge | ✅ |
| L1.2 | Говорити про ріст і умови: promotion, salary, contract | If I Were You…: Giving Advice on Big Career Decisions | ✅ |
| L3.1 | Вживати make: a mistake, a decision, money | Starting Over: How to Handle Big Changes | ✅ |
| L3.2 | Вживати do: a favour, the shopping, homework | Starting Over: How to Handle Big Changes | ✅ |
| L3.3 | Вживати take: a break, a photo, a taxi | Starting Over: How to Handle Big Changes | ✅ |
| L3.4 | Вживати have: a meeting, a shower, a good time | Starting Over: How to Handle Big Changes | ✅ |
| L4.1 | Вживати фразові дієслова дому й одягу: take off, put on, turn off |  | ⬜ |
| L5.2 | Утворювати прикметники з -ful, -less, -able | Name That Feeling: Why Your Emotional Vocabulary Matters | ✅ |
| L5.3 | Утворювати іменники з -ment, -tion, -ness, -er | Nomophobia: Can You Survive Without Your Phone? | ✅ |
| L6.1 | Протиставляти через although, even though | Gen Z vs Millennials: Who Has It Harder? | ✅ |
| L6.3 | Протиставляти між реченнями: however, on the other hand | Gen Z vs Millennials: Who Has It Harder? | ✅ |
| R1.3 | Розуміти значення фрази з контексту |  | ⬜ |

### B1+ — 16

| Вузол | Уміння | Урок | Стан |
|---|---|---|---|
| G1.6 | Розрізняти два значення think, have, see: I think проти I'm thinking |  | ⬜ |
| G4.2 | Пояснювати видимий слід нещодавньої дії: You look tired. Have you been…? | Living Paycheck to Paycheck: Gen Z and Money | ✅ |
| G4.3 | Обирати Simple для «скільки зроблено», Continuous для «як довго» | Living Paycheck to Paycheck: Gen Z and Money | ✅ |
| G5.2 | Пояснювати причину в минулому через Past Perfect | You Won't Believe What Happened: Telling a Great Story | ✅ |
| G5.3 | Говорити про досвід до моменту в минулому: had never done before | You Won't Believe What Happened: Telling a Great Story | ✅ |
| G6.6 | Ставити теперішній час після when, as soon as про майбутнє | AI in Your Daily Life: What Happens Next? | ✅ |
| G8.3 | Шкодувати про теперішнє: I wish + Past | I Wish I'd Known: What People Regret Most – and Why | ✅ |
| G12.3 | Пропускати займенник, коли він додаток: the book I told you about | App Wars: Pitch the App of the Future | ✅ |
| G13.3 | Розрізняти stop, remember, try з -ing і з to | React or Respond? Keeping Calm Under Pressure | ✅ |
| L3.5 | Підбирати прикметник до іменника: heavy traffic, strong coffee | B1 програма № 18 | ⬜ |
| L4.4 | Ставити займенник посередині: take it off, а не take off it | Why Do We React Like That? The Science of Losing Your Temper | ✅ |
| L5.4 | Утворювати протилежне через un-, in-, im-, dis- |  | ⬜ |
| L6.2 | Протиставляти через despite, in spite of + іменник або -ing | Say It Without Exploding: How to Express Emotions Calmly | ✅ |
| L6.4 | Пояснювати мету: so that, in order to | Work From Anywhere: The Remote Work Debate | ✅ |
| R1.5 | Читати текст на 300+ слів без словника |  | ⬜ |
| F5.3 | Говорити про бажання й мрії: I'd love to, I wish | I Wish I'd Known: What People Regret Most – and Why | ✅ |

### B2 — 7

| Вузол | Уміння | Урок | Стан |
|---|---|---|---|
| G4.4 | Лишати дієслова стану в Simple: have known, а не have been knowing |  | ⬜ |
| G5.5 | Описувати тривалу дію до моменту в минулому: had been waiting |  | ⬜ |
| G8.4 | Шкодувати про минуле: I wish + had done | I Wish I'd Known: What People Regret Most – and Why | ✅ |
| G12.4 | Додавати інформацію через кому без that: My brother, who lives… |  | ⬜ |
| G12.5 | Вживати where, when у відносних підрядних |  | ⬜ |
| G12.6 | Ставити прийменник у кінець: the person I spoke to |  | ⬜ |
| G13.6 | Вживати make і let без to: She made me wait | Helicopter or Free-Range? Parenting Styles Today | ✅ |

### C1 — 8

| Вузол | Уміння | Урок | Стан |
|---|---|---|---|
| G17.1 | Ставити наголос через cleft: It was the price that…, What we need is… | Say It Without Exploding: How to Express Emotions Calmly | ✅ |
| G17.2 | Інверсія після заперечних слів: Never have I…, Not only did we…, Rarely do… |  | ⬜ |
| G17.3 | Інверсія після Only / No sooner / Hardly: Only then did we realise…, No sooner had… than |  | ⬜ |
| G17.4 | Підсилювати сказане: do / does для наголосу (We do appreciate…), the very, at all |  | ⬜ |
| G19.2 | Розрізняти needn't have done і didn't need to |  | ⬜ |
| G19.3 | Умови без if: unless, provided (that), as long as, otherwise, but for |  | ⬜ |
| G19.4 | Формальні умовні з інверсією: Should you need…, Were we to…, Had I known… |  | ⬜ |
| G19.5 | Говорити про бажане й уявне: It's (high) time we…, I'd rather you…, as if / as though |  | ⬜ |

### C2 — 15

| Вузол | Уміння | Урок | Стан |
|---|---|---|---|
| G20.1 | Вживати subjunctive у формальних вимогах: insist that he be, it is essential that she attend |  | ⬜ |
| G20.2 | Еліпсис і заміна замість повторів: so do I, I hope so, if not, do so |  | ⬜ |
| G20.3 | Інверсія й fronting заради стилю: So great was the demand that…, Little did they know… |  | ⬜ |
| G20.4 | Обирати час і вид заради відтінку: I was hoping…, I'd been meaning to… |  | ⬜ |
| L9.1 | Вживати ідіоми й фразеологію природно і в правильному регістрі |  | ⬜ |
| L9.2 | Розрізняти відтінки близьких слів: thrifty / stingy, assertive / pushy |  | ⬜ |
| L9.3 | Розуміти й вживати гру слів, іронію, евфемізми |  | ⬜ |
| L9.4 | Точно перефразовувати, зберігаючи значення й тон |  | ⬜ |
| R3.1 | Розуміти складні художні й публіцистичні тексти з усіма відтінками |  | ⬜ |
| R3.2 | Помічати стилістичні прийоми: іронію, алюзію, недомовленість |  | ⬜ |
| R3.3 | Критично оцінювати аргументи й упередженість джерела |  | ⬜ |
| F10.1 | Вільно перемикати регістр залежно від аудиторії |  | ⬜ |
| F10.2 | Вживати риторичні прийоми: три пункти, контраст, риторичні питання |  | ⬜ |
| F10.3 | Імпровізувати й відповідати на несподіване без підготовки |  | ⬜ |
| F10.4 | Доречно жартувати, вживати іронію й недомовленість |  | ⬜ |

### Ділова англійська B1–B2 (128) — 5

Теми L10, L11, F11, W2 додано 2026-12-20. Того ж дня коди отримали 13 уроків
(B2: співбесіда, стартап, переговори, клієнти, злиття, маркетинг, продажі,
криза, PR, відгук, бренд, бюджет; B1: лист-скарга). Без уроку лишились:

| Вузол | Уміння | Урок | Стан |
|---|---|---|---|
| L10.4 | Говорити про наради й проєкти: agenda, task, update, on schedule, behind schedule | Meetings & Facilitation (C1) | ✅ |
| L11.4 | Підсумовувати й закривати угоду: So, to sum up…, Let's put that in writing |  | ⬜ |
| F11.1 | Говорити телефоном і в онлайн-дзвінку: представитися, залишити повідомлення, перепитати |  | ⬜ |
| W2.1 | Писати короткий діловий лист із проханням чи запитом |  | ⬜ |
| W2.3 | Писати лист після зустрічі: що вирішили, наступні кроки |  | ⬜ |
| W2.4 | Тримати ввічливий діловий тон: Could you…, I would appreciate…, Thank you for… |  | ⬜ |
| L10.7 | Розповідати про компанію (A2, 161) | BizConnect Pro A2, модуль 1 | ⬜ |
| F11.6 | Розповідати про свою роботу (A2, 161) | BizConnect Pro A2, урок 6 | ⬜ |
| L10.8 | Описувати показники: rise, fall, reach a peak (B1, 161) | BizConnect Pro A2, урок 35 | ⬜ |
