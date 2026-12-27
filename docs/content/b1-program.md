# Life Happens in English: B1 — документація програми

*Копія документа власника, покладена в репозиторій 2026-12-15, щоб сесії Claude мали її під рукою. Уроки 1–8 є на платформі, Map codes проставлено (урок 8 — приватна чернетка; в ньому лист A підписано Sam, а не Lena: у сюжеті два покупці). Інші документи, на які посилається програма: `visual-style-guide.md`, `new-mechanics.md` (у цій теці), `../lesson-codes.md`, `../lesson-import.md`.*

Оновлено: 2026-12-26. Статус: **написано всі 43 уроки** (модулі 1–10 закрито) + 4 бонусні уроки (44–47).

## Про програму

- **Назва:** Life Happens in English: B1 (продовження A2-програми *Life Happens in English*, яку варто перейменувати на *…: A2*).
- **Рівень:** B1. Закриває головну прогалину бібліотеки (B1 між A2-програмою і B2-уроками).
- **Роль:** флагман школи й Edugine — «вічні B1» як цільова аудиторія; уроки-досвіди з симуляціями.
- **Джерело:** 41 урок шкільного курсу B1(+) Сергія (Units 1–7, уроки 1–42; уроку 30 немає). Матеріал переписано під механіки Edugine: Wordwall / LearningApps / Google Drive-аудіо не використовуються, застарілі приклади (Covid, фільми 90-х, статистика) прибрано, теми тіла й гендерних стереотипів прибрано.
- **Структура:** 10 модулів × 4 уроки + 3 квести = 43 уроки (40 звичайних + Checkpoint 1, Checkpoint 2, Final Quest).

**Опис програми (452 зн.):**
> A complete B1 English course for adults who are ready to say more than the basics. 40 interactive lessons cover films and free time, style and shopping, hobbies, technology, life changes, work and generations, family, emotions and life choices. Learners move from present tenses to the third conditional through roleplays, debates, detective games and real-life tasks: writing a complaint, telling a story, making small talk at a conference. Level: B1.

## Правила, які діють для всіх уроків

Головне джерело — `Edugine-Lesson-Handoff.md`, `Edugine-Lesson-Development-Guide.docx`, `claude/platform-updates-2026-12.md`, `lesson-codes.md`, `visual-style-guide.md`, `new-mechanics-2026-12.md`. Коротко:

- **Назва уроку:** [пошукова тема]: [хук], без граматики. **Назви активностей:** «Механіка — цікава зрозуміла назва» (граматичні терміни в назвах активностей дозволені, для SEO).
- **Опис:** ≤500 знаків; граматика в 1-му реченні, хук, SEO-хвіст.
- **6–7 активностей**, жодна механіка не повторюється в уроці, ≥3 оцінювані; відкриття щоразу різне; Lesson Board після контексту («📋 Lesson Board — open here»), лише промпт інфографіки + Teacher's note, приклади з персонажів уроку.
- **Map codes:** 1–4 коди карти на урок у поле Map codes; для кожної вправи — у нотатках, яке вміння тренує. Коди вправ `{@…}` не ставити, поки платформа не підтримує. Якщо вміння немає на карті — «чекає коду».
- **Reading / Video** (не «Content Block»): Markdown, `==виділення==` 5–10 одиниць лексики; граматику під noticing не виділяти; діалоги — кожна репліка окремим абзацом, ім'я жирним; без `***…***`. Вступ до Video ≤ ~300 зн.
- **Swipe Battle з мітками:** `Labels: left = …, right = …` + до якої мітки кожна картка; Correct? ON = right. Класичний режим — 12–16 карток, 28–33% неправильних near-miss.
- **Speaking Challenge:** картки по одній, студент говорить на своїй черзі. Екран сам підписує картку за тим, як вона написана: 1–4 слова → «Use this word»; закінчується на «...» → «Finish this sentence»; довше речення з . ? ! → «Use this phrase»; довше без розділового знака в кінці → «Talk about this» (тема лишається на всю чергу). Завдання — одним коротким реченням в описі набору (студент бачить його під карткою як «Task»). Картки одного виду в наборі; для списку питань — Talk Time.
- **True/False:** випадковий порядок, без чергування T/F.
- **Ролі:** імена гендерно-нейтральні (Alex, Sam, Robin, Jordan, Kai, Sasha, Charlie, Jamie, Kim, Taylor, Riley, Casey, Noa); без he/she про гравців. Персонажі текстів — будь-якої статі. Логіка сценаріїв перевіряється (мотив, звідки в ролей підказки).
- **Нові механіки (Sentence Builder, Find the Mistake)** доступні тьюторам. Sentence Builder — усі правильні порядки через `/`, пастки, підказка-дія. Find the Mistake — лише заміна одного слова. Find і Correct the Mistake не в одному уроці.
- **Відео:** лише YouTube; без перевіреного відео — пошуковий запит + критерії.
- **🎨 Images:** у кожному уроці — обкладинка 16:9 + сцена для кожної Hidden Role / Mission Briefing / Drama Event / Roleplay Quest; стиль v7 (`visual-style-guide.md`). Обкладинка прямо показує дію/тему уроку; ігрові ролі не зображуються.

## Карта програми

Статус: ✅ написано · ⬜ ще ні. Map codes для ⬜ — попередні, уточнюються під час написання.

### Module 1: Films & Free Time
*How we live, watch and choose. Learners compare their usual routines with what's happening in their lives right now, rate films with strong adjectives, recommend what to watch and write reviews that sell.*

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 1 | Daily Routines in English: What If You Swapped Lives for a Month? | Present simple vs continuous, stative verbs | G1.3 G1.4 G1.5 | L2 | ✅ |
| 2 | Talking About Films: Fantastic, Terrible or Just Average? | Gradable vs extreme adjectives + modifiers | F2.1 F2.2 (граматика — чекає коду) | L1 | ✅ |
| 3 | Giving Recommendations in English: What Should I Watch Tonight? | recommend / suggest / How about + -ing, I'd rather | F3.2 G13.1 F2.2 | L3 | ✅ |
| 4 | How to Write a Film Review in English: Make People Want to Watch It | Present simple passive | G9.1 G9.5 R1.1 | L4 | ✅ |

### Module 2: Style & Shopping
*What we wear and what we pay for it. Learners describe outfits, compare fashion trends, shop for clothes and complain when something goes wrong.*

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 5 | Clothes Vocabulary in English: How Much Is Your Outfit Really Worth? | Countable / uncountable / plural-only nouns, a pair of | G14.4 L2.4 (plural-only nouns — чекає коду) | L7 | ✅ |
| 6 | Fast Fashion vs Sustainable Fashion: Is Cheap Really Cheaper? | Comparatives & superlatives + much / far / a bit | G14.1 G14.2 G14.6 F3.3 | L8 | ✅ |
| 7 | Shopping for Clothes in English: Does It Really Suit Me? | (not) as…as, fit / suit / match | G14.5 L2.4 F3.1 | L9 | ✅ |
| 8 | How to Write a Complaint Email in English: Get Your Money Back | Past simple passive, formal register | G9.2 L2.4 F4.1 F4.2 | L10 | ✅ |

### Module 3: Passions & Habits

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 9 | Weird Hobbies, Serious Benefits: Would You Try Extreme Ironing? | -ed / -ing adjectives + prepositions | L5.1 | L5 | ✅ |
| 10 | Find Your Passion: How People Discover What They Love | Verb + -ing / to-infinitive | G13.1 G13.2 G13.4 | нове (ідея з відео L5) | ✅ |
| 11 | Small Changes, Big Results: Building Healthy Habits | the more…, the more; too / enough | G14.3 G14.6 | L11 (без теми зовнішності) | ✅ |
| 12 | Nomophobia: Can You Survive Without Your Phone? | Quantifiers | G14.4 L5.3 | L19 | ✅ |
| 13 | **Checkpoint 1** — Midway Quest: The Weekend Festival Challenge | Ревізія модулів 1–3 | G1.3 G9.1 G9.2 L5.1 G13.1 G14.3 G14.4 G14.5 (ревізія: лише вузли, які урок справді повторює) | L6, L12 | ✅ |

### Module 4: Tech & Tomorrow

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 14 | Career Pivot: Your Next Move in an AI World | will / going to / present continuous for future | G6.1 G6.2 G6.4 G6.5 | L20 | ✅ |
| 15 | App Wars: Pitch the App of the Future | Defining relative clauses | G12.1 G12.3 | L21 | ✅ |
| 16 | AI in Your Daily Life: What Happens Next? | Future time clauses (as soon as, once, until) | G6.6 | L22 (тема змінена — *Will AI Replace Teachers?* уже є) | ✅ |
| 17 | Happy Accidents: Inventions Nobody Planned | Past simple vs past continuous | G2.4 F1.1 | L23 | ✅ |

### Module 5: Life Changes

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 18 | Starting Over: How to Handle Big Changes | get + adjective / past participle; go/do/get/take collocations | L3.1 L3.2 L3.3 L3.4 (get + adj / pp — чекає коду) | L31 | ✅ |
| 19 | Challenge or Blessing? People Who Changed Everything | Present perfect vs past simple | G3.1 G3.3 G3.4 | L32 | ✅ |
| 20 | Adopt or Not? Is a Pet Right for You? | First conditional | G7.1 | L34 | ✅ |
| 21 | Work From Anywhere: The Remote Work Debate | Linking: so that, unless, as long as, as a result | L6.4 L6.5 G7.5 | L35 (без Covid) | ✅ |

### Module 6: Generations at Work

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 22 | Millennials at Work: The Training Video Nobody Asked For | Subject vs object questions | G1.5 G2.3 (питання до підмета — чекає коду) | L13 (YouTube Sz0o9clVQu8) | ✅ |
| 23 | Too Old for This Job? Ageism at Work | used to / be used to / get used to | G2.5 G13.4 | L14 | ✅ |
| 24 | Living Paycheck to Paycheck: Gen Z and Money | Present perfect continuous | G4.1 G4.2 G4.3 | L15 | ✅ |
| 25 | Gen Z vs Millennials: Who Has It Harder? | whereas, while, on the other hand, both…and | L6.1 L6.3 | L16 | ✅ |

### Module 7: People Skills

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 26 | Small Talk at a Conference: Beyond the Weather | Question tags | F6.1 F6.2 G1.5 (question tags — чекає коду) | L17 | ✅ |
| 27 | Could You Tell Me…? Asking Politely Without Sounding Rude | Indirect questions | G11.3 F4.2 | нове | ✅ |
| 28 | Office Rumours: How One Sentence Changed by Lunchtime | Reported speech (statements) | G11.1 G11.2 | нове | ✅ |
| 29 | You Won't Believe What Happened: Telling a Great Story | Past perfect + storytelling phrases | G5.1 G5.2 G5.3 F1.1 F1.3 | L33 | ✅ |
| 30 | **Checkpoint 2** — Midway Quest 2: Startup Weekend – 48 Hours to Launch | Ревізія модулів 4–7 | G6.6 G12.1 G3.4 G7.1 G11.1 G11.3 G5.1 L6.1 (ревізія: вузли, які урок справді повторює) | L18, L24, L36 | ✅ |

### Module 8: Family & Growing Up

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 31 | Helicopter or Free-Range? Parenting Styles Today | make / let / allow + object | G13.6 | L25 (YouTube ZJmT3cjqdFQ) | ✅ |
| 32 | Great Expectations: Who Sets the Rules When You Move Back Home? | must vs have to, mustn't vs don't have to | G10.1 G10.2 | L26 | ✅ |
| 33 | Screen Time for Kids: Is There a Right Answer? | Possibility: might / may / probably | G10.4 | L27 | ✅ |
| 34 | Late Bloomers or Early Starters: Is There a Right Age to Succeed? | can / could / be able to / manage to | G10.10 (be able to / manage to — чекає коду) | L28 | ✅ |

### Module 9: Emotions

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 35 | Name That Feeling: Why Your Emotional Vocabulary Matters | Emotion adjectives + prepositions | G16.3 L5.2 F1.3 | L37 | ✅ |
| 36 | Speak Up, Stay Calm: How to Say What You Need at Work | What-clauses: What I need is… | G17.1 L6.2 F4.1 (G17.1 — вузол C1, тут базова форма) | L39 | ✅ |
| 37 | Why Do We React Like That? The Science of Losing Your Temper | blame sb for, apologise for, lose one's temper | G13.4 L4.3 L4.4 | L40 | ✅ |
| 38 | React or Respond? Keeping Calm Under Pressure | Imperatives, try + -ing for strategies | G13.3 | L41 | ✅ |

### Module 10: Choices & Regrets

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 39 | If I Were You…: Giving Advice on Big Career Decisions | Second conditional, If I were you | G7.2 G7.4 L1.2 F5.1 | L38 | ✅ |
| 40 | What If I Had Said No? Sliding Doors Moments That Changed Careers | Third conditional + education collocations | G8.1 | L29 | ✅ |
| 41 | I Wish I'd Known: What People Regret Most – and Why | wish + past simple / past perfect | G8.3 G8.4 F5.3 | нове | ✅ |
| 42 | Missed Opportunities: They Should Have Said Yes | should have / shouldn't have | G8.5 | нове | ✅ |
| 43 | **Final Quest: The B1 Life Challenge – One Year Later** | Ревізія всього курсу; повтор завдання уроку 1 для «до/після» | — (змішана ревізія) | L42 | ✅ |

### Bonus: Work & Real Life

Окремий модуль поза основною послідовністю: вчитель бере урок, коли групі потрібна ця тема. Уроки закривають вміння, яких курс не тренував.

| # | Урок | Граматика / фокус | Map codes | Джерело | Статус |
|---|---|---|---|---|---|
| 44 | You're on Mute!: Surviving Online Calls and Work Emails | фрази для дзвінків, ввічливі листи, непрямі питання, Would you mind + -ing | F11.1 W2.1 W2.4 G11.3 G13.1 | нове | ✅ |
| 45 | The Lost Laptop: Whose Is It and Who Picked It Up? | whose, фразові дієслова офісу й стосунків | G12.2 L4.1 L4.3 L4.4 | нове | ✅ |
| 46 | Unbelievable, Unforgettable, Unacceptable: Hotel Reviews That Went Viral | un- / dis- / in- / im-, -ment, сполучення слів | L5.4 L5.3 L3.5 | нове | ✅ |
| 47 | The Longest Read: The Man Who Sold the Eiffel Tower | довгий текст без словника (486 слів), значення з контексту, however / despite, I think / I'm thinking | R1.5 R1.3 L6.2 L6.3 G1.6 | нове | ✅ |

## Деталі написаних уроків (1–47)

| # | Активності (механіки) | Симуляція / сцена | Персонажі текстів |
|---|---|---|---|
| 1 | Talk Time → Reading (Life Swap Diary) → Speed Match → 📋 → Word Choice → Correct the Mistake → Word Cards → Hidden Role | Hidden Role «Life Swap Live» (Alex, Kai = hidden, Sasha, Robin) | Maya (Manchester), Diego, Mrs Alves |
| 2 | Multiple Choice (genre) → Reading (Film Club chat) → 📋 → Sorting → Word Bank → Taboo → Speaking Challenge → Speed Debate | — | Film Club: Leo, Amira, Kofi, Hanna |
| 3 | Elevator Pitch → Sequence → 📋 → Swipe Battle → Sorting → Correct the Mistake → Multiple Choice → Roleplay Quest | Roleplay Quest «Movie Night Negotiation» (Alex, Sam, Jordan, Robin) | Hanna, Kofi |
| 4 | True/False → Reading (*The Last Ferry* review) → 📋 → Fill the Gap → Word Choice → Sequence → Story Builder | — | вигадані фільми й автори |
| 5 | Video («How much is your outfit?», YouTube-запит) → Speed Match → 📋 → Sorting → Word Choice → Word Cards → Mission Briefing | Mission Briefing «Lost Luggage» (Sam, Charlie, Jamie, Noa) | — |
| 6 | Predict & Verify (30-Item Challenge) → Jigsaw Reading → 📋 → Correct the Mistake → Fill the Gap → Swipe Battle → Drama Event | Drama Event «Save the Brand» (бренд LOOP) | Zoe |
| 7 | Swipe Battle (labels: Customer / Shop assistant) → Reading (Personal Shopper) → 📋 → Multiple Choice → Word Bank → Taboo → Roleplay Quest | Roleplay Quest «Vintage Market» (Kim, Taylor, Riley, Casey) | Nadia, Ben |
| 8 | Speaking Challenge → Reading (two complaint emails) → Speed Match → 📋 → Sorting → Fill the Gap → Sequence → Story Builder | — | Lena Fischer, Sam Okafor |

| 9 | Odd One Out (справжнє чи вигадане хобі) → Reading (інтерв'ю екстремального прасувальника) → 📋 → Word Choice → Complete the Chat → Translate It → Roleplay Quest | Roleplay Quest «Hobby Fair» | — |
| 10 | Speed Debate → Jigsaw Reading «Late Bloomers» → 📋 → Sorting → Rephrase → Sentence Builder → Mission Briefing | Mission Briefing «Passion Workshop: Noa» | late bloomers (реальні історії) |
| 11 | True/False (vote, міфи про звички) → Reading (правило двох хвилин) → 📋 → Word Bank → Find the Mistake → Sentence Builder → Drama Event | Drama Event «30-Day Office Challenge» | — |
| 12 | Debate Roulette → Reading (48 годин без телефона) → 📋 → Multiple Choice → Word Formation → Translate It → Hidden Role | Hidden Role «Digital Detox Retreat» | — |
| 13 | Taboo (слова модулів 1–3) → Reading (лист менеджерки фестивалю) → 📋 → Correct the Mistake → Speed Match → Translate It → Roleplay Quest | Roleplay Quest «Festival Crew: Save the Weekend» (Alex, Sam, Jordan, Robin) | Dana (менеджерка) |
| 14 | Swipe Battle (професії; мітки Safe / At risk) → Reading (три кар'єрні плани) → 📋 → Word Choice → Complete the Chat → Translate It → Mission Briefing | Mission Briefing «Plan B: Help Charlie» | Elena, Marcus, Jin |
| 15 | Multiple Choice (vote, справжні й вигадані історії стартапів) → Reading (Startup Night) → 📋 → Fill the Gap → Find the Mistake → Sentence Builder → Elevator Pitch | Elevator Pitch «App Wars» | Priya, Tomás, Lea |
| 16 | Use the Word (техніка вдома) → Predict & Verify (дивні новини про AI вдома) → 📋 → Correct the Mistake → Rephrase → Complete the Chat → Drama Event | Drama Event «The Smartest Flat in Town Has a Bad Day» (асистент HOMI) | — |
| 17 | Swipe Battle (факти про винаходи; мітки True / Not true) → Jigsaw Reading (мікрохвильовка, пеніцилін, стікери, чипси) → 📋 → Word Bank → Find the Mistake → Translate It → Hidden Role | Hidden Role «The Museum of Happy Accidents» (Jordan = фейк) | Spencer, Fleming, Silver і Fry, Crum |

| 18 | Talk Time (великі зміни) → Reading (блог Кая: переїзд до Лісабона) → 📋 → Sorting (make / do / take / have) → Odd One Out → Translate It → Roleplay Quest | Roleplay Quest «Welcome to Riverton: Newcomers Night» (Alex, Sam, Jordan, Robin) | Kai |
| 19 | Speaking Challenge (поворотні моменти) → Jigsaw Reading (Bethany Hamilton, J.K. Rowling, Steve Jobs) → 📋 → Find the Mistake → Rephrase (for / since) → Complete the Chat → Mission Briefing | Mission Briefing «Podcast 'Second Chances'» | реальні люди |
| 20 | Swipe Battle (мітки Fact / Myth, реальність власника тварини) → Reading (чат Taylor і Jamie про пса Bruno) → 📋 → Correct the Mistake → Sentence Builder → Speed Match → Hidden Role | Hidden Role «Happy Paws Shelter» (Kim = прихований) | Taylor, Jamie |
| 21 | Speed Debate → Reading (цифровий кочівник Noa проти Sam, фаната офісу) → 📋 → Word Choice → Rephrase (unless / as long as) → Translate It → Drama Event | Drama Event «Big Decision at BrightBox» | Noa, Sam |

| 22 | Video (YouTube Sz0o9clVQu8) → 📋 → Sorting (питання до підмета / до додатка) → Sentence Builder → Find the Mistake → Complete the Chat → Roleplay Quest | Roleplay Quest «Day One at PixelPeak» (Alex, Sam, Jordan, Robin) | — |
| 23 | Debate Roulette → Reading (Morgan: з листоноші в програмісти) → 📋 → Rephrase (used to) → Correct the Mistake (be / get used to) → Translate It → Mission Briefing | Mission Briefing «The Hiring Panel» | Morgan |
| 24 | Odd One Out (гроші) → Reading (фінансовий щоденник Riley) → 📋 → Word Bank → Sentence Builder → Complete the Chat (видимий слід дії) → Elevator Pitch | Elevator Pitch «Money Makeover» | Riley |
| 25 | Swipe Battle (мітки Millennials / Gen Z) → Jigsaw Reading (колонки Casey і Noa) → 📋 → Word Choice → Rephrase → Translate It → Drama Event | Drama Event «Live TV: The Great Generations Debate» | Casey, Noa |

| 26 | True/False (vote, small talk у різних країнах) → Reading (5 правил нетворкінгу) → 📋 → Word Choice (question tags) → Sentence Builder (G1.5) → Complete the Chat → Hidden Role | Hidden Role «Coffee Break at FutureTech» (Robin = шпигун) | Sasha Lind |
| 27 | Speed Match (пряме → ввічливе питання) → Reading (два листи Jamie) → 📋 → Correct the Mistake → Rephrase → Translate It → Roleplay Quest | Roleplay Quest «Mystery Guests at the Grand Aurora Hotel» | Jamie |
| 28 | Taboo (офіс) → Reading (чат, з якого почалася чутка) → 📋 → Word Bank → Find the Mistake (say / tell) → Sentence Builder → Mission Briefing | Mission Briefing «Who Started the Rumour?» | Kim, Taylor, Riley, Casey, Noa |
| 29 | Sequence (вірусна історія в аеропорту) → Reading (Charlie в Римі) → 📋 → Correct the Mistake → Rephrase → Complete the Chat → Drama Event | Drama Event «The Dinner Party Story Battle» | Charlie |
| 30 | Swipe Battle (Correct / Wrong, граматика модулів 4–7) → Reading (лист організатора Startup Weekend) → 📋 → Correct the Mistake → Complete the Chat → Translate It → Roleplay Quest | Roleplay Quest «One Hour Before the Final Pitch» | Noa |

| 31 | Video (YouTube ZJmT3cjqdFQ) → 📋 → Talk Time → Sorting (make / let vs allow) → Rephrase → Complete the Chat → Hidden Role | Hidden Role «The Class Parents' Chat: No Phones on the School Trip?» (Jordan = журналіст) | — |
| 32 | Multiple Choice (vote, вік виїзду з дому в ЄС) → Reading (пост Sky, 29) → 📋 → Word Choice (must / have to) → Correct the Mistake (mustn't / don't have to) → Speed Match → Roleplay Quest | Roleplay Quest «The Family Meeting: Write a House Agreement» | Sky, Drew |
| 33 | Debate Roulette → Jigsaw (Morgan, Sasha, Jamie, Dr Ari Hale) → 📋 → Fill the Gap → Find the Mistake → Translate It → Mission Briefing | Mission Briefing «The Family Tech Plan» | — |
| 34 | Predict & Verify (Julia Child, Harland Sanders, Vera Wang, Malala) → 📋 → Use the Word → Word Bank → Sentence Builder (can / could, G10.10) → Correct the Mistake (be able to / managed to, без коду) → Elevator Pitch | Elevator Pitch «My Bold New Start» | Taylor |

| 35 | Speaking Challenge → Reading (emotional granularity, Lisa Feldman Barrett) → 📋 → Word Choice (adj + prep, G16.3) → Talk Time → Word Formation (-ful / -less, L5.2) → Roleplay Quest | Roleplay Quest «The Retrospective: How Did the Failed Launch Really Feel?» | — |
| 36 | **Задача першою:** Elevator Pitch (перша спроба: робочі ситуації) → Reading (дві розмови Sky з менеджером Robin про навантаження; Rosenberg, NVC) → 📋 → Sentence Builder (What-clauses) → Use the Word → Rephrase → Complete the Chat (доречність тону) → Drama Event (друга спроба) | Drama Event «The Team Meeting Before the Big Launch» | Sky, Robin |
| 37 | Swipe Battle (Myth / Fact про гнів, з джерелами) → Reading (голод, сон, Bushman, Gottman) → 📋 → Fill the Gap (prep + -ing) → Talk Time → Sentence Builder (займенник посередині, L4.4) → Complete the Chat (L4.3) → Hidden Role | Hidden Role «The Reply-All Incident» (Jordan = винуватець) | — |
| 38 | Speed Debate → Reading (5 способів заспокоїтися: UCLA 2007, Stanford 2023, Gross) → 📋 → Word Choice (stop / remember / try) → Use the Word → Rephrase → Translate It → Mission Briefing | Mission Briefing «The Wedding Day Crisis» | Noa, Kai |
| 39 | **Задача першою:** Talk Time (перша спроба порад) → Reading (кар'єрна колонка «Ask Morgan») → 📋 → Word Choice (G7.2) → Use the Word → Rephrase (If I were you, G7.4) → Speed Match (кар'єрна лексика, L1.2) → Roleplay Quest (друга спроба) | Roleplay Quest «The Mentoring Session» | Alex, Sam, Robin, Jordan |
| 40 | Predict & Verify (Jobs і каліграфія, Harrison Ford, Brian Acton, J.K. Rowling — з джерелами) → 📋 → Fill the Gap (G8.1) → Speaking Challenge → Find the Mistake → Sentence Builder → Drama Event | Drama Event «The Post-Mortem: Why Did We Lose the Big Client?» | — |
| 41 | Multiple Choice (голосування про жалі) → Reading (Bronnie Ware, Daniel Pink, Gilovich & Medvec) → 📋 → Sorting (wish тепер / минуле, G8) → Talk Time → Translate It (G8.4) → Complete the Chat (G8.3) → Hidden Role | Hidden Role «The Ten-Year Reunion» (Jordan вдає ідеальне життя) | — |
| 42 | **Задача першою:** Debate Roulette (перша спроба: оцінити рішення) → Jigsaw Reading (Decca і Beatles, Blockbuster і Netflix, Kodak, Ronald Wayne — з джерелами) → 📋 → Word Choice (G8.5) → Use the Word → Correct the Mistake → Complete the Chat (ввічлива критика) → Mission Briefing (друга спроба) | Mission Briefing «The Board Reviews NorthStar's Year» | — |
| 43 | Talk Time (ті самі питання, що в уроці 1 — «до / після») → Reading (лист продюсерів Life Swap) → 📋 → Rephrase → Find the Mistake → Complete the Chat (станції, весь курс, без кодів) → Hidden Role | Hidden Role «Life Swap Reunion Live» (Kai знову вигадує — як в уроці 1) | Alex, Sasha, Robin, Kai |
| 44 | Speaking Challenge → Reading («7 гріхів онлайн-дзвінків») → 📋 → Speed Match → Word Choice (непрямі питання, G11.3) → Talk Time → Rephrase (Would you mind, G13.1) → Drama Event | Drama Event «The Call From Hell» + спільний лист після дзвінка | Sam, Alex |
| 45 | Talk Time → Reading (звіт охорони) → 📋 → Speed Match → Sentence Builder (whose, G12.2) → Use the Word → Swipe Battle (фразові дієслова, L4.1) → Hidden Role | Hidden Role «The Lost Laptop» | Robin, Charlie, Morgan, Jess |
| 46 | Speaking Challenge → Reading (три відгуки + відповідь менеджера) → 📋 → Sorting (un- / dis- / in- / im-, L5.4) → Use the Word → Word Choice (сполучення, L3.5) → Odd One Out (-ment, L5.3) → Mission Briefing | Mission Briefing «Hotel Managers: Save the Reputation» | Ana, Mark, Yuki |
| 47 | Talk Time → Reading (Victor Lustig, 1925, з джерелом) → 📋 → Multiple Choice (головне в тексті, R1.5) → Speed Match (значення з контексту, R1.3) → Rephrase (however / despite, L6.2) → Speaking Challenge (I think / I'm thinking) → Jigsaw | Jigsaw «Detectives in 1925 Paris» | Lustig, Poisson (реальні) |

**Дорослий тон (26.12, Сергій: «дорослий, але цікавий»):** урок 9 отримав кут «хобі проти вигорання» (новий заголовок, клуб метання сокир замість равликових перегонів); у 15 — історії реальних стартапів замість фейкових застосунків; у 16 — витік з камери замість 40 піц; у 17 — правдоподібні робочі винаходи; у 20 — реальність власника тварини замість фактів про золоту рибку. Далі: робота, гроші, стосунки, рішення — без «мультяшних» сюжетів.

**Правила з модуля 9 (Сергій, 26.12: «так» на пропозицію):**
- граматичні вправи не йдуть трьома підряд: між ними коротка розмова про себе (Talk Time, Use the Word, Speaking Challenge) на ту саму граматику;
- неправильні варіанти — помилки, які роблять україномовні студенти (We work since…, She said me…, make him to…, can для можливості), а не вигадані форми; у Complete the Chat перевіряється й доречність тону (грубо / холодно / обриває розмову);
- приблизно кожен третій урок — «задача першою»: перша спроба без підготовки, потім текст і граматика, наприкінці друга спроба (перший такий — 36);
- справжні факти, дослідження й історії реальних людей у текстах — з рядком *Source: …* наприкінці; вигадані персонажі без джерел. У Swipe Battle Myth / Fact пояснення містить, хто це дослідив.
- уроки 26–34 підтягнуто: шість наборів Complete the Chat / Word Choice отримали реальні помилки замість вигаданих.

**Повторення і підтягування уроків 1–25 (26.12):**
- у домашньому кожного уроку 3–43 є п'ята вправа «Review From Lesson N» на тему уроку на 2 раніше (після квесту — на 3), з кодом тієї теми: кожна граматика повертається через тиждень-два;
- в уроки 3–25 додано коротку розмову про себе на граматику уроку між першою і другою граматичною вправою (Talk Time / Use the Word / Speaking Challenge), в уроці 5 переставлено Use the Word; уроки 3 і 8 тепер мають 8 активностей;
- у домашніх уроків 1–25 замінено неправильні варіанти в Complete the Chat і Word Choice (були обрізані фрази на кшталт «Overall.») на типові помилки й недоречні за тоном відповіді; з уроку 1 прибрано повтори в Word Choice;
- квести 13, 30, 43: кожна станція тепер тренує одну тему й має код (13: G1, G13; домашнє G14, G9, G16.3 · 30: G3, G6, G12.1; домашнє G7, G2, G11, G5 · 43: G8, G10, G7; домашнє G13, G4); розминки (Taboo, Swipe Battle) і лексика лишилися змішаними, без кодів;
- після цього (рахуючи й коди тем) лише 10 вмінь курс тренує в одному уроці (G12.3, L1.2, L2.9, L4.3, L4.4, L5.3, L6.2, L6.3, L6.5, R1.1); було 51;
- «задача першою» в уроках 1–25 не перероблялася: це зміна будови уроку, а не вправ.

**Перевірка фактів (26.12).** Звірено всі тексти з реальними фактами (уроки 35, 37, 38, 40, 41, 42, 47) з джерелами. Підтвердилися: Barrett, Anglia Ruskin 2022 (hangry, PLOS ONE), Bushman 2002, Gottman, Pennebaker, Lieberman 2007, Stanford 2023 (cyclic sighing, Cell Reports Medicine), Jobs 2005, Bronnie Ware, Gilovich & Medvec 1995, Netflix і Blockbuster ($50 млн, за спогадами Randolph), Decca 1962 (фраза про гітарні гурти за Epstein). Виправлено:
- урок 40: Rowling — «about a dozen» відмов замість «twelve» (цифра різниться); WhatsApp — «up to» $19 млрд; додано джерела до історій Ford і Rowling;
- урок 41: World Regret Survey — «more than 20,000 people in over 100 countries» (фінальна цифра Pink — понад 26 000 із 130+ країн; 16 000 була ранньою);
- урок 42: Kodak — «first handheld digital camera»; Wayne — «left the partnership and gave up his share for $800» і примітка, що сам Wayne не вважає це продажем;
- урок 47: «five or six businessmen», «more than 7,000 tonnes», «some time later» (джерела розходяться), джерело — Smithsonian Magazine з приміткою про розбіжності.

**Програма на платформі:** «Life Happens in English: B1» (приватна, `7aa99b32-6ff7-4d3d-9d12-4e659c825c42`), 10 модулів як тут; кожен збережений урок додається у свій модуль через `PUT /api/programs/<id>`.

**Домашні (уроки 9–43):** у кожного уроку окреме домашнє (`homework_for`) — 4 соло-вправи з кодами, різні механіки від уроку до уроку (Word Formation, Rephrase, Odd One Out, Complete the Chat, Translate It, Sentence Builder, Fill the Gap, Correct / Find the Mistake, Speed Match, Word Choice). Промпти картинок для уроків 9–43 — `b1-image-prompts.md`.

**Картинки:** промпти обкладинок і сцен для уроків 1–7 написані в старих стилях (v4–v6) — перегенерувати у v7. Урок 8 — промпт обкладинки у v7.

**Правки після оновлень платформи (грудень 2026), уже видані:** Markdown-тексти Reading для уроків 1, 2, 4, 5, 7; Swipe Battle з мітками в уроці 7; нейтральні імена ролей в уроках 1, 3, 5, 7.

## Відкриті питання

1. **Вміння, яких немає на карті** (19.12 коди дописано, де карта вже має близький вузол; решта «чекає коду»): gradable / extreme adjectives (2); plural-only nouns (5); get + adj / pp (18); питання до підмета (22); question tags (26); непрямі питання (27, поки G11.3); be able to / manage to (34); adjective + preposition (35); what-clauses на рівні B1 (36, поки G17.1 з C1). be / get used to (23) і verb + preposition (37) закрито через G13.4. Якщо ці вміння додадуть на карту — дописати коди.
2. **Коди вправ `{@…}`** — чекають підтримки платформи; до того — у нотатках для автора.
3. **Can-do для модулів і запис «до/після»** (урок 1 ↔ Final Quest) — запропоновано для позиціонування флагмана, не затверджено.
4. **Обкладинки уроків 1–7** — перегенерувати у v7.