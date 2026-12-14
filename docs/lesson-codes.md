# Коди карти в уроках

Правило Edugine (рішення Сергія, 2026-12-14): **кожен урок має коди карти
компетенцій.**

- **Нові уроки** розробляємо одразу з кодами: спершу вирішуємо, які вміння
  карти урок тренує, і ставимо їхні коди, а вже потім добираємо вправи.
- **Уже створеним урокам** коди дописуємо поступово, починаючи з уроків
  рівня B1, далі A2 і B2.

Навіщо: за кодами учень і викладач бачитимуть на карті, які уроки
опрацьовують потрібне вміння, а згодом вправи з уроків оновлюватимуть карту
учня. План цілком — `docs/karta/plan-learning-loop.md`.

## Як поставити коди уроку

1. Відкрийте урок у редакторі, поле **Tags**.
2. Додайте тег `karta:` + код із довідника нижче й натисніть Enter:
   - `karta:G11` — урок про тему (кластер) загалом;
   - `karta:G11.3` — урок про конкретне вміння.
3. Кілька кодів — кілька тегів. Регістр не важливий (редактор збереже
   `karta:g11.3`, це той самий код).

Правила:

- Ставимо лише ті вміння, які урок **справді тренує** (є пояснення і
  вправи), а не всі, що трапляються в тексті. Зазвичай 1–4 коди.
- Точніше — краще: якщо урок про одне-два вміння, ставимо коди вмінь
  (`karta:G11.3`), якщо про тему широко — код теми (`karta:G11`).
- Урок може мати не більше **15 тегів** разом зі звичайними (довжина тегу —
  до 30 знаків). Коди карти мають пріоритет.
- **Не вигадуємо коди.** Якщо вміння немає в довіднику (A1, C1, C2,
  Business English), код не ставимо, а записуємо урок у список «чекає коду»
  (напр. у примітці до уроку чи в окремому документі). Коди для цих рівнів
  з'являться, коли карту розширять (`docs/karta/plan-learning-loop.md`,
  розділ 4).

## Коди окремих вправ

Пізніше в кожної вправи теж буде код уміння (формат `{@G11.3}` у масовому
імпорті). **Поки програма цей формат не підтримує — не ставте його:** тег
лишиться видимим учням у тексті завдання. Коди тестового банку (`{A25 G11}`,
`docs/bulk-import.md`) — інша річ, їх і далі ставимо лише в тесті.

## Чек-лист для нового уроку

- [ ] Визначено 1–4 вміння карти, які урок тренує.
- [ ] Коди `karta:…` додано в Tags.
- [ ] Вправи справді перевіряють ці вміння.
- [ ] Якщо вміння немає в довіднику — урок записано в «чекає коду».

## Довідник кодів (карта A2–B2)

Джерело — `docs/karta/nodes.csv` і кластери в міграції 089. Якщо карту
змінюють, цей список оновлюють разом із ними. Поруч з кодом вміння — рівень
(B1+ = верхня частина B1).

### Граматика

**`karta:G1` — Теперішні часи: Simple / Continuous, дієслова стану** (A2–B1)

- `karta:G1.1` · A2 · Говорити про звички, розклади й факти (Present Simple, -s у 3-й особі)
- `karta:G1.2` · A2 · Описувати, що відбувається зараз (Present Continuous)
- `karta:G1.3` · B1 · Розрізняти постійне і тимчасове: usually проти these days
- `karta:G1.4` · B1 · Не ставити дієслова стану в Continuous: know, like, smell
- `karta:G1.5` · B1 · Будувати питання й заперечення в теперішніх часах
- `karta:G1.6` · B1+ · Розрізняти два значення think, have, see: I think проти I'm thinking

**`karta:G2` — Минуле: Past Simple / Continuous, used to** (B1)

- `karta:G2.1` · A2 · Розповідати про завершені події в минулому (Past Simple)
- `karta:G2.2` · A2 · Знати минулі форми й дієприкметники частих неправильних дієслів
- `karta:G2.3` · A2 · Питати й заперечувати в Past Simple через did
- `karta:G2.4` · B1 · Поєднувати тло і подію: was doing, коли щось сталося
- `karta:G2.5` · B1 · Говорити про минулі звички: used to

**`karta:G3` — Present Perfect: досвід, результат, for / since** (B1)

- `karta:G3.1` · B1 · Розповідати про життєвий досвід: ever, never
- `karta:G3.2` · B1 · Говорити про результат, важливий зараз: I've lost my keys
- `karta:G3.3` · B1 · Говорити, як довго щось триває досі: for, since
- `karta:G3.4` · B1 · Обирати Past Simple, коли час події названо
- `karta:G3.5` · B1 · Вживати just, already, yet

**`karta:G4` — Present Perfect Continuous проти Simple** (B1–B2)

- `karta:G4.1` · B1+ · Утворювати Present Perfect Continuous для тривалої дії до тепер
- `karta:G4.2` · B1+ · Пояснювати видимий слід нещодавньої дії: You look tired. Have you been…?
- `karta:G4.3` · B1+ · Обирати Simple для «скільки зроблено», Continuous для «як довго»
- `karta:G4.4` · B2 · Лишати дієслова стану в Simple: have known, а не have been knowing

**`karta:G5` — Past Perfect** (B1–B2)

- `karta:G5.1` · B1 · Показувати, що одна подія сталася раніше за іншу (Past Perfect)
- `karta:G5.2` · B1+ · Пояснювати причину в минулому через Past Perfect
- `karta:G5.3` · B1+ · Говорити про досвід до моменту в минулому: had never done before
- `karta:G5.4` · B2 · Поєднувати by the time, before, after з Past Perfect
- `karta:G5.5` · B2 · Описувати тривалу дію до моменту в минулому: had been waiting

**`karta:G6` — Майбутнє: will / going to / Present Continuous** (B1)

- `karta:G6.1` · A2 · Говорити про плани й наміри: going to
- `karta:G6.2` · B1 · Вирішувати в момент мовлення, обіцяти, пропонувати: will
- `karta:G6.3` · B1 · Прогнозувати за тим, що видно зараз: It's going to rain
- `karta:G6.4` · B1 · Говорити про домовленості з календаря: I'm seeing the dentist at 4
- `karta:G6.5` · B1 · Висловлювати прогноз-думку: I think it will…
- `karta:G6.6` · B1+ · Ставити теперішній час після when, as soon as про майбутнє

**`karta:G7` — Умовні 1 і 2 типу** (B1)

- `karta:G7.1` · B1 · Говорити про реальну умову в майбутньому: if + Present, will
- `karta:G7.2` · B1 · Говорити про уявну умову тепер: if + Past, would
- `karta:G7.3` · B1 · Обирати між реальною та уявною умовою за змістом
- `karta:G7.4` · B1 · Радити через If I were you
- `karta:G7.5` · B1+ · Вживати unless, as long as, in case
- `karta:G7.6` · A2 · Говорити про загальні закономірності: if you heat ice, it melts

**`karta:G8` — Умовні 3 типу, змішані, wish** (B2)

- `karta:G8.1` · B2 · Говорити про уявне минуле: if + had done, would have done
- `karta:G8.2` · B2 · Поєднувати минулу умову з теперішнім наслідком (змішані умовні)
- `karta:G8.3` · B1+ · Шкодувати про теперішнє: I wish + Past
- `karta:G8.4` · B2 · Шкодувати про минуле: I wish + had done
- `karta:G8.5` · B2 · Висловлювати жаль і критику через should have, could have

**`karta:G9` — Пасив** (B1–B2)

- `karta:G9.1` · B1 · Вживати пасив у теперішньому: is made, is spoken
- `karta:G9.2` · B1 · Вживати пасив у минулому: was built
- `karta:G9.3` · B1+ · Вживати пасив у Present Perfect: has been stolen
- `karta:G9.4` · B1+ · Вживати пасив з модальними й майбутнім: will be sent, can be done
- `karta:G9.5` · B1+ · Додавати by + виконавець лише тоді, коли це важливо
- `karta:G9.6` · B2 · Говорити про послугу: have something done

**`karta:G10` — Модальні: обов'язок, можливість, припущення** (B1–B2)

- `karta:G10.1` · B1 · Говорити про обов'язок: must, have to
- `karta:G10.2` · B1 · Розрізняти «не треба» і «не можна»: don't have to проти mustn't
- `karta:G10.3` · B1 · Радити: should, ought to
- `karta:G10.4` · B1 · Говорити про можливість зараз: might, may, could
- `karta:G10.5` · B1+ · Робити впевнений висновок про тепер: must be, can't be
- `karta:G10.6` · B2 · Робити висновок про минуле: must have done, can't have done
- `karta:G10.7` · B1 · Просити й питати дозволу: can, could, would you mind

**`karta:G11` — Непряма мова** (B1–B2)

- `karta:G11.1` · B1 · Переказувати твердження зі зсувом часу назад: She said she was…
- `karta:G11.2` · B1 · Розрізняти say і tell: told me, said that
- `karta:G11.3` · B1+ · Переказувати питання з прямим порядком слів: asked where I lived
- `karta:G11.4` · B1+ · Переказувати прохання й накази: asked me to, told me not to
- `karta:G11.5` · B2 · Не зсувати час, коли сказане досі правда
- `karta:G11.6` · B2 · Переказувати через suggest, offer, refuse, explain

**`karta:G12` — Відносні: who / which / that / whose** (B1–B2)

- `karta:G12.1` · B1 · Пояснювати, про кого чи що мова: who, which, that
- `karta:G12.2` · B1 · Вживати whose
- `karta:G12.3` · B1+ · Пропускати займенник, коли він додаток: the book I told you about
- `karta:G12.4` · B2 · Додавати інформацію через кому без that: My brother, who lives…
- `karta:G12.5` · B2 · Вживати where, when у відносних підрядних
- `karta:G12.6` · B2 · Ставити прийменник у кінець: the person I spoke to

**`karta:G13` — Герундій та інфінітив** (B1–B2)

- `karta:G13.1` · B1 · Ставити -ing після enjoy, mind, finish, avoid
- `karta:G13.2` · B1 · Ставити to + дієслово після want, decide, plan, hope
- `karta:G13.3` · B1+ · Розрізняти stop, remember, try з -ing і з to
- `karta:G13.4` · B1 · Ставити -ing після прийменника: interested in doing, before leaving
- `karta:G13.5` · B1 · Пояснювати мету через to: I went out to buy bread
- `karta:G13.6` · B2 · Вживати make і let без to: She made me wait

**`karta:G14` — Порівняння і кількість** (A2–B1)

- `karta:G14.1` · A2 · Порівнювати: cheaper, more expensive
- `karta:G14.2` · A2 · Називати найкраще з групи: the cheapest, the most expensive
- `karta:G14.3` · B1 · Говорити про надмір і достатність: too, enough
- `karta:G14.4` · B1 · Говорити про кількість: much, many, a few, a little
- `karta:G14.5` · B1 · Порівнювати через as … as, not as … as
- `karta:G14.6` · B1+ · Підсилювати порівняння: much better, a bit cheaper

### Лексика

**`karta:L1` — Робота і кар'єра** (B1)

- `karta:L1.1` · B1 · Говорити про пошук роботи: apply, CV, interview, vacancy
- `karta:L1.2` · B1 · Говорити про ріст і умови: promotion, salary, contract
- `karta:L1.3` · B1 · Описувати робочий день: meeting, deadline, report, schedule
- `karta:L1.4` · B1+ · Описувати свою роль: be responsible for, deal with, in charge of

**`karta:L2` — Побут, подорожі, послуги** (A2–B1)

- `karta:L2.1` · A2 · Говорити про подорожі й транспорт: flight, delay, cancelled, boarding
- `karta:L2.2` · A2 · Розмовляти в кафе й ресторані: bill, tip, order
- `karta:L2.3` · B1 · Говорити про житло й ремонт: rent, landlord, leak, fix
- `karta:L2.4` · B1 · Купувати й повертати товар: refund, receipt, exchange
- `karta:L2.5` · B1 · Домовлятися з лікарем і в аптеці: appointment, prescription

**`karta:L3` — Колокації make / do / take / have** (B1)

- `karta:L3.1` · B1 · Вживати make: a mistake, a decision, money
- `karta:L3.2` · B1 · Вживати do: a favour, the shopping, homework
- `karta:L3.3` · B1 · Вживати take: a break, a photo, a taxi
- `karta:L3.4` · B1 · Вживати have: a meeting, a shower, a good time
- `karta:L3.5` · B1+ · Підбирати прикметник до іменника: heavy traffic, strong coffee

**`karta:L4` — Фразові дієслова побуту** (B1)

- `karta:L4.1` · B1 · Вживати фразові дієслова дому й одягу: take off, put on, turn off
- `karta:L4.2` · B1 · Вживати фразові дієслова справ: run out of, sort out, pick up
- `karta:L4.3` · B1 · Вживати фразові дієслова стосунків: get on with, look after
- `karta:L4.4` · B1+ · Ставити займенник посередині: take it off, а не take off it

**`karta:L5` — Словотвір** (B1–B2)

- `karta:L5.1` · B1 · Розрізняти прикметники на -ing і -ed: boring, bored
- `karta:L5.2` · B1 · Утворювати прикметники з -ful, -less, -able
- `karta:L5.3` · B1 · Утворювати іменники з -ment, -tion, -ness, -er
- `karta:L5.4` · B1+ · Утворювати протилежне через un-, in-, im-, dis-

**`karta:L6` — Зв'язки: although, despite, however, so that** (B1–B2)

- `karta:L6.1` · B1 · Протиставляти через although, even though
- `karta:L6.2` · B1+ · Протиставляти через despite, in spite of + іменник або -ing
- `karta:L6.3` · B1 · Протиставляти між реченнями: however, on the other hand
- `karta:L6.4` · B1+ · Пояснювати мету: so that, in order to
- `karta:L6.5` · B1 · Пов'язувати причину й наслідок: because, so, as a result

### Читання

**`karta:R1` — Читання: суть, деталь, висновок** (B1)

- `karta:R1.1` · B1 · Розуміти головну думку короткого тексту
- `karta:R1.2` · B1 · Знаходити конкретну деталь: цифру, ім'я, дату
- `karta:R1.3` · B1 · Розуміти значення фрази з контексту
- `karta:R1.4` · B1+ · Розуміти ставлення автора чи героя
- `karta:R1.5` · B1+ · Читати текст на 300+ слів без словника

### Мовлення

**`karta:F1` — Розповісти про досвід і події** (B1)

- `karta:F1.1` · B1 · Розповідати про подію з минулого послідовно
- `karta:F1.2` · B1 · Розповідати про свій досвід: Have you ever…?
- `karta:F1.3` · B1+ · Описувати враження й почуття від події

**`karta:F2` — Думка, згода, заперечення** (B1)

- `karta:F2.1` · B1 · Висловлювати думку і пояснювати чому
- `karta:F2.2` · B1 · Погоджуватися й заперечувати ввічливо
- `karta:F2.3` · B1+ · Наводити аргумент і відповідати на контраргумент

**`karta:F3` — Порівняти варіанти й обрати** (B1)

- `karta:F3.1` · B1 · Порівнювати два варіанти за кількома ознаками
- `karta:F3.2` · B1 · Обирати й обґрунтовувати вибір: I'd rather, I'd prefer
- `karta:F3.3` · B1+ · Зважувати плюси й мінуси

**`karta:F4` — Пояснити проблему, поскаржитися, попросити** (B1–B2)

- `karta:F4.1` · B1 · Пояснювати, що пішло не так
- `karta:F4.2` · B1+ · Ввічливо просити про рішення
- `karta:F4.3` · B2 · Наполягати, коли відмовляють, і пропонувати компроміс

**`karta:F5` — Гіпотетичне** (B1–B2)

- `karta:F5.1` · B1 · Говорити про уявну ситуацію тепер
- `karta:F5.2` · B2 · Говорити про інший можливий хід минулого
- `karta:F5.3` · B1+ · Говорити про бажання й мрії: I'd love to, I wish
