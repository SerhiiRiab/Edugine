# Edugine — стиль-гайд ілюстрацій (оновлено 2026-11-27)

*Копія документа власника, покладена в репозиторій 2026-12-15, щоб сесії Claude мали її під рукою.*

Затверджений стиль (v7): Cinematic Realistic Lifestyle Photography — автентичне, наче випадкове фото з дорогого travel / lifestyle / editorial журналу, зняте професійним фотографом на 35 мм. Фотореалізм, природні люди й емоції, денне або м'яке золоте світло, трохи холодна нейтральна кольорокорекція, приглушені витончені кольори, чистий правдоподібний фон.

Від v6 лишається: живий спонтанний момент замість пози, конкретний опис людей, жодного тексту. Змінюється: світло й кольори (холодніше, нейтральніше, без жовто-помаранчевого), емоції природніші (без театральності), фон чистіший (без бардаку й випадкових предметів).

## Історія тестів

- v1 «cinematic film still + фіолетово-сині акценти» → глянцева AI-картинка (моделі, листівкові кліше).
- v2 «documentary, Portra 400» → надто сіро й буденно.
- v3 «big-budget film still, strong contrast, deep shadows» → красиво, але похмуро.
- v4 «bright cinematic» → світло, але без естетики, яку хочеться зберегти.
- v5 «Pinterest lifestyle, soft light» → м'яко, але пласко й нудно.
- v6 «candid street-style, золоте сонце, смішний момент» → живо, але занадто тепло; на фіолетовому інтерфейсі виглядало як фільтр.
- v7 (поточна) — cinematic realistic lifestyle, трохи холодна нейтральна гама, природні емоції, чистий фон. Обкладинки B1 L1–L5 і все, що зроблено в v6, перегенерувати в v7.

## STYLE BLOCK — COVER (завжди без змін)

```
Cinematic realistic lifestyle photograph, like an authentic candid shot from a high-end travel, lifestyle or editorial magazine, taken on 35mm by a professional photographer. Ultra-photorealistic, natural human appearance: realistic faces, skin texture, anatomy and body proportions. Natural daylight or soft golden-hour light, slightly cool neutral colour grading, balanced white balance, realistic skin tones, muted sophisticated colours, soft highlights and realistic shadows, subtle cinematic depth of field. A stylish, contemporary young adult with a distinctive face, hairstyle and outfit, caught in a spontaneous, genuine moment with natural body language — not posing, not theatrical. Clean, believable location with realistic details and no unnecessary clutter. No cartoon, illustration, 3D or CGI look, no plastic skin or beauty filters, no oversaturation or warm orange cast, no HDR or artificial sharpness, no distorted hands or faces, no AI artefacts, no readable text, no logos, no watermarks.
```

Якщо на обкладинці двоє і більше людей — замінити «A stylish, contemporary young adult with a distinctive face, hairstyle and outfit» на «Stylish, contemporary people with distinctive faces, hairstyles and outfits».

## STYLE BLOCK — SCENE (для симуляцій, завжди без змін)

```
Cinematic realistic lifestyle photograph, like an authentic candid shot from a high-end travel, lifestyle or editorial magazine, taken on 35mm by a professional photographer. Ultra-photorealistic, natural human appearance: realistic faces, skin texture, anatomy and body proportions. Natural daylight or soft golden-hour light (through windows if indoors), slightly cool neutral colour grading, balanced white balance, realistic skin tones, muted sophisticated colours, soft highlights and realistic shadows, subtle cinematic depth of field. Stylish, contemporary people with distinctive faces, hairstyles and outfits, in a lively, spontaneous moment with natural body language — not posing, not theatrical. One clean, believable location with realistic details and natural depth, no unnecessary clutter. No cartoon, illustration, 3D or CGI look, no plastic skin or beauty filters, no oversaturation or warm orange cast, no HDR or artificial sharpness, no distorted hands or faces, no AI artefacts, no readable text, no logos, no watermarks.
```

## STYLE BLOCK — BOARD (інфографіка для Lesson Board, v3 2026-12-29)

Інфографіка — це не фото: тут потрібен текст, тому стиль v7 до неї не застосовується.

**v2 (власник, 2026-12-29: «занадто дитячі… стильними та дорослими»):** перша версія (різнокольорові пастельні картки, «line icons») давала веселку з мультяшними іконками й іскорками. Тепер один акцентний колір на всю картинку, серифний заголовок, іконок мінімум, і явно сказано, чого не має бути.

**v3 (власник, 2026-12-29): кольори бренду.** Основа на всіх дошках — корпоративний **електрик індиго #6F00FF**: заголовок, заголовки карток, тонкі лінії. Текст — темний індиго #1C1440 на теплому білому #FAF9F6. **Акцент змінюється по модулях** (у межах модуля однаковий), лише для ключових слів у прикладах і рядка «Watch out». Кольори йдуть по колу:

| № модуля по колу | Акцент |
|---|---|
| 1, 6, 11… | teal #0FA3A3 |
| 2, 7… | golden yellow #F2A900 |
| 3, 8… | coral #F26B5B |
| 4, 9… | emerald green #12A66A |
| 5, 10… | fuchsia pink #D6338A |

Бонусні уроки йдуть як наступний модуль. У блоці нижче підставляємо `{accent}` і `{hex}`.

```
Sophisticated editorial infographic for professionals learning English, in the style of a Monocle or Financial Times explainer slide, or an Apple keynote slide. Strict grid layout, generous margins, strong typographic hierarchy: a large confident title in an elegant modern serif, card headings and body text in a clean geometric sans-serif. Brand palette: electric indigo (#6F00FF) is the main colour — the title, card headings, thin rule lines and card outlines; body text in deep indigo-ink (#1C1440) on a warm off-white background (#FAF9F6); ONE accent colour, {accent} ({hex}), used only for the key words in the examples and the "Watch out" line. Cards are flat panels with sharp or barely rounded corners, separated by thin hairlines, no drop shadows. At most one small minimalist monoline icon per card, or none. Example sentences set like pull quotes, the key words in bold {accent}. Calm, premium, grown-up — no cartoon, clip-art, mascots, emoji, bubbles, stickers, sparkle or motion lines, childish or playful shapes, no other colours, no pastel colour blocks, no gradients. Use ONLY the text given below, spelled exactly as written, in English; no other words, no placeholder text, no gibberish letters. No photos, no people, no logos, no watermarks, no 3D, no clutter.
```

Далі: «Text on the image (exactly):» — заголовок, 2–5 карток (заголовок + 1–3 рядки), смуга з 3 прикладами з персонажів уроку, рядок «Watch out:» з типовою помилкою; до ~80 слів. Формат:

```
Format: wide 16:9 (1920×1080), readable on a shared screen in a video call; the title on top, the cards in a row or a 2×2 grid, the examples strip and the "Watch out" line at the bottom.
```

Перевірка: кожне слово збігається з промптом. Файли: `B01 Title LEVEL.png` (друга картинка на ту саму дошку — `B02 …`), поруч з обкладинками `Title LEVEL.png` і сценами `S01 Title LEVEL.png`. Claude ставить їх через `PUT /api/lessons/<id>/image` з активністю дошки як `target`. Промпти B1: Word-документ «Lesson Board — промпти інфографіки, B1 (v3, кольори бренду)» (2026-12-29).

## Промпт-шаблон

```
[STYLE BLOCK — COVER або SCENE]
Scene: [одна локація, момент; КОНКРЕТНО описати людей: вік, тип, етнічність, зачіска, одяг; чітко показати дію, яка відповідає темі уроку]
Format: [COVER або SCENE]
```

### COVER

```
Format: wide 16:9, poster-worthy composition with one clear focal point, readable as a small thumbnail.
```

### SCENE

```
Format: wide 16:9 establishing shot of the place and atmosphere; people may appear, but no single person dominates the foreground.
```

## Нагадування генератору в довгій серії

Коли картинки починають «пливти» (напр. у ChatGPT після 5–6 генерацій), перед наступним промптом:

```
Keep exactly the same visual style as before: cinematic realistic lifestyle photography, authentic candid 35mm editorial shot, slightly cool neutral colour grading, muted sophisticated colours, natural daylight, realistic skin and anatomy, natural spontaneous expressions, clean background, no warm orange cast, no text anywhere.
```

## Правила

- Головні герої за замовчуванням — сучасні стильні молоді дорослі 20–35, природні й живі. Інший вік — лише коли цього вимагає тема (покоління, ейджизм, сім'я, гумор на контрасті). Вони теж стильно одягнені.
- Момент, а не поза — але без театральності. Обкладинка = спонтанний живий момент (сміється, здивовано обертається, ледь не впустила чашку). Емоції природні: усмішка, підняті брови, щирий сміх — не роззявлений у крику рот і не карикатурна гримаса. У Scene: уникати слів «screams», «jaw dropped», «horror», «over-the-top»; писати «laughs», «looks surprised», «raises her eyebrows».
- Обкладинка прямо показує тему уроку: дія в кадрі = те, чого вчить урок. Сюжет уроку кавер не мусить розкривати — інтрига працює.
- Не писати «attractive / beautiful» у Scene: — генератор видає глянцеву модель. Працюють «stylish, contemporary», «distinctive face» і конкретний опис одягу.
- Завжди описувати людей конкретно (вік, етнічність, зачіска, одяг до деталей). Чергувати стать і типаж між уроками, щоб обличчя не повторювалися.
- Не повторювати локацію двох обкладинок поспіль.
- Ігрові ролі не зображаються як конкретні персонажі. Персонажі текстів (Content Block, Predict & Verify, Sequence, Jigsaw) — можна. Група гравців — змішана за статтю, без підписів. У сценах Hidden Role не показувати зачіпки, які видають прихованого гравця.
- Жодного тексту. Вивіски, вітрини, пакети, екрани, маркізи, блокноти, принти — без літер і логотипів.
- Одна локація, чистий фон. Без бардаку, випадкових предметів і листівкових кліше. Якщо безлад — частина теми (кімната фейкового інфлюенсера), назвати 2–3 конкретні предмети, а не «messy room».
- Простота композиції. Не більше 2–3 об'єктів, які мають взаємодіяти. Складні конструкції (картонний літак + намальоване тло + асистент) генератор провалює.
- Світло: природне денне за замовчуванням, м'яке золоте — коли це пасує сцені. Ніч і дощ — лише якщо цього вимагає тема. Кольори завжди трохи холодні й нейтральні.
- Без алкоголю в кадрі (освітня платформа): напої — кава, чай, сік, вода.
- Без реальних людей і брендів; телефони — «generic smartphone with no recognisable brand design».
- Брендові кольори Edugine — в інтерфейсі, не в картинці. Серійність тримає style block.
- Для серії — один генератор.
- Фотофон на уроці — тільки сильно розмитий і затемнений; текст завжди на суцільній картці.
- Перевірка: (а) немає тексту й логотипів; (б) руки, обличчя, телефони, ключі без артефактів; (в) немає пластикової шкіри й «модельності»; (г) немає теплого помаранчевого відтінку; (д) тема читається в мініатюрі; (е) обличчя не повторює попередні уроки; (є) момент живий, але не театральний.

## Типові доповнення до промпту

- Пакети / брендування: «Shopping bags are plain, no logos, no text.»
- Вітрина / вивіска: «Shop window shows only dark reflections, no letters.»
- Екран: «Screen shows only blurred, unreadable content, no titles, no text.»
- Маркіза: «The marquee shows only glowing light bulbs, no letters.»
- Блокнот: «Notebook pages show only scribbles and doodles.»
- Руки: «Hands are anatomically correct.»
- Напої: «Drinks are soft drinks, coffee or water only.»
- Телефон: «The phone is a generic smartphone with no recognisable brand design.»

## VISUAL STYLE — повна версія (референс, не вставляти в кожен промпт)

Cinematic Realistic Lifestyle Photography. Create photorealistic images that look like authentic, candid lifestyle photographs taken by a professional photographer, not AI-generated illustrations.

### Photography & realism

- Ultra-photorealistic, natural human appearance.
- Realistic facial features, skin texture, anatomy and body proportions.
- Authentic facial expressions and spontaneous human interactions.
- Natural poses and believable body language.
- Professional editorial and documentary lifestyle photography.
- Subtle cinematic depth of field, realistic lens rendering.
- High-quality 35mm photography aesthetic.

### Lighting & colours

- Natural daylight or soft golden-hour lighting, depending on the scene.
- Slightly cool, neutral colour grading.
- Balanced white balance, realistic skin tones.
- Muted, sophisticated colours with natural contrast.
- Avoid excessive yellow, orange or oversaturated tones.
- Soft highlights and realistic shadows.

### Composition

- Cinematic but natural framing.
- Clear visual focus on the main characters and their actions.
- Believable environments with realistic details.
- Clean, coherent backgrounds without unnecessary visual clutter.
- Natural depth and perspective.

### People

- Modern, stylish, contemporary-looking people.
- Diverse and distinctive faces, hairstyles and clothing.
- Avoid repetitive character appearances across different images.
- Natural, attractive but realistic people.
- Avoid exaggerated facial expressions and theatrical poses.

### Avoid

- Cartoon, illustration, 3D render or CGI aesthetics.
- Plastic-looking skin and artificial beauty filters.
- Oversaturated colours and excessive warm colour casts.
- Unrealistic anatomy, distorted hands, faces or limbs.
- AI artefacts, visual noise, messy backgrounds and random objects.
- Excessive HDR, artificial sharpness and overprocessed effects.
- Readable text, logos or watermarks unless explicitly requested.

Overall impression: A beautiful, authentic photograph from a high-end travel, lifestyle or editorial magazine. Cinematic, contemporary, natural and believable.
