# Lesson import (JSON)

Use this to create a whole lesson in one request: the lesson, all its
activities and their items. The lesson is always saved as a **private
draft** in the key owner's account. After that it is edited like any other
lesson.

There are two ways in:

- **API:** `POST /api/import/lesson` with a personal API key.
- **File:** the **Import lesson (JSON)** button on *My Lessons* (**admins only**)
  takes the same JSON as a file and imports it as the signed-in user.

## API keys

*Settings → API keys* (**admins only**; tutors and coordinators don't see it):

1. Name the key (e.g. "Claude") → **Create key**.
2. Copy it: `egk_…`. **It is shown once.** Only its SHA-256 is stored.
3. The list shows each key's prefix, creation date and last use.
   **Revoke** stops a key at once.

You can have up to 10 active keys. A key acts as its owner. A key works only
while its owner is an admin: if the role changes, the API refuses the key.
The **Import lesson (JSON)** button needs no key; it is admin only too.

## Request

```bash
curl -X POST https://www.edugine.app/api/import/lesson \
  -H "Authorization: Bearer egk_…" \
  -H "Content-Type: application/json" \
  --data @lesson.json
```

Add `"dry_run": true` to the JSON (or `?dry_run=true` to the URL) to only
check the lesson. Nothing is written and you get a summary:

```bash
curl -X POST "https://www.edugine.app/api/import/lesson?dry_run=true" \
  -H "Authorization: Bearer egk_…" -H "Content-Type: application/json" --data @lesson.json
```

**Limits:**

- request body: 512 KB;
- activities per lesson: 40;
- lines or items per activity: 300;
- characters per line: 2000.

## Format

```json
{
  "title": "Past Simple: holidays",
  "description": "Regular and irregular verbs in holiday stories.",
  "language": "en",
  "level": "B1",
  "map_codes": ["G3", "G3.2"],
  "vocabulary": [
    { "word": "set off", "meaning": "to start a journey", "example": "We set off at six in the morning.",
      "translations": { "uk": "вирушати" } },
    { "word": "souvenir", "meaning": "a small thing you buy to remember a trip", "translations": { "uk": "сувенір" } }
  ],
  "vocabulary_after": 1,
  "student_pitch": { "uk": "Вихідні в іншому місті: квитки, готель і сувеніри. Після уроку ви спокійно розпитаєте дорогу і розкажете, як минула поїздка." },
  "activities": [
    {
      "mechanic": "content_block:reading",
      "title": "Read: My trip to Lviv",
      "items": [{
        "text": "Last summer I went to Lviv...",
        "discussionQuestions": ["Where did you go last summer?"],
        "trueFalseCards": [{ "statement": "The writer went to Odesa.", "isTrue": false }]
      }]
    },
    {
      "mechanic": "fill_the_gap",
      "title": "Past forms",
      "lines": [
        "I **went** to the sea last year.",
        "She ___ a lot of photos. | took"
      ]
    },
    {
      "mechanic": "true_false",
      "title": "True or false?",
      "mode": "vote",
      "lines": "Lviv is in the west of Ukraine | T\nLviv is by the sea | F"
    },
    {
      "mechanic": "multiple_choice",
      "title": "Choose",
      "items": [{ "question": "Yesterday I ___ late.", "options": ["get up", "got up", "getted up"], "correctIndex": 1 }]
    }
  ]
}
```

### Lesson fields

| Field | |
|---|---|
| `title` | required, up to 100 characters |
| `description` | optional, up to 500 characters |
| `language` | `en` (default), `uk`, … |
| `level` | `A1` `A2` `B1` `B2` `C1` `C2` or omitted |
| `map_codes` | competency-map codes (`G11`, `G11.3`; `docs/lesson-codes.md`), up to 15. **Admin keys only.** An unknown code is an error. For anyone else the field is ignored with a warning. `{@G11.3}` inside lines is not supported yet. With an admin key, a lesson that ends up with no codes (left out on import; on edit, left out while the lesson has none, or `[]`) is saved with a warning «This lesson has no map codes…» (plan К5). |
| `vocabulary` | the lesson's key words (111) and useful phrases (155): up to 40 words + 20 phrases, `{ "word", "meaning", "example", "translations", "kind" }`. `"kind": "phrase"` marks a useful phrase (`"It's not my cup of tea"`; left out or `"word"` = a word) — students see phrases in their own «Корисні фрази» block, and My Vocabulary can filter them; tie the phrases to the lesson's speaking tasks. `word` (≤ 80) and `meaning` (≤ 200) are required: **meaning = a short explanation in simple English**, so it works for students of any language. `translations` = `{ "uk": "…" }` by language code (≤ 200 each, up to 10 languages; `uk` now, more when the site is localized) — students see the translation in their language first, else the meaning. `example` (≤ 300) is optional. Spaces are trimmed; a word repeated (case ignored) is a warning. Shown in the live lesson when the host presses «Vocabulary», and on the lesson page. A dry run reports the number of words. |
| `vocabulary_after` | where the live lesson shows the words as their own step (115): after activity N (1-based, whole number 0–100). Default **1** = after the first activity, the warm-up; `0` = not automatically (only the host's «Vocabulary» button). A number not before any activity is a warning (the words then don't appear on their own). |
| `student_pitch` | what the student reads about the lesson in the lesson sheet on their map (123): `{ "uk": "…" }` by language code (add `pl`, `de`… later), ≤ 300 characters each. 1–2 sentences: what happens in the lesson + what you can do after it, in the student's language, no grammar terms, no SEO. Left out = kept on edit; `null` / `{}` = cleared. Without it the sheet shows the description minus its «A practical… / Ideal for…» sentences. Saved right after the lesson; if that fails (before 123) a warning says so. |
| `homework_for` | import only (144): the id of one of your lessons — this lesson becomes **its homework**. Students who were in that live lesson get it automatically (no due date, no assigning). One homework per lesson; not for student tests or another homework. Use only exercises a student can do alone (Fill the Gap, Word Choice, Correct the Mistake, Sentence Builder, Translate It, Label It, Complete the Chat, Dialogue Path, Odd One Out, Word Formation, Rephrase, Find the Mistake, True/False, Speed Match, Listen & Type / Quiz / Choose / Match); a warning says so otherwise. Map codes aren't needed. The export shows `homework_for` and, on the lesson, `homework_lesson_id`; edit a homework with `PUT /api/lessons/<its id>`. |

### Activity fields

| Field | |
|---|---|
| `mechanic` | the mechanic id, see the table below. Reading / Video: `content_block:reading`, `content_block:video` |
| `title` | required, up to 100 characters (the content set's title) |
| `mode` | optional; the default and the allowed values are in the table below |
| `lines` | for mechanics with a line format: an array of lines or one string with `\n`. The same text as the bulk import in the editor (`docs/bulk-import.md`). A line can end with an item tag like `{A7 G3}`. Blank lines are skipped. |
| `separator` | optional: `comma`, `tab`, `dash`, `semicolon`, `pipe`. The default is the mechanic's own (see the table) |
| `correct` | Swipe Battle only: mark all pairs correct (`true`, the default) or incorrect |
| `items` | for the other mechanics: an array of item objects (shapes below) |

### Mechanics

**With `lines`** (one item per line):

| mechanic | line | separator | mode |
|---|---|---|---|
| `fill_the_gap` | `She ___ to school. \| goes` or `I **am/'m** from Kyiv.` | comma (the parts use `\|`) | individual |
| `word_choice` | `sentence \| correct answer(s) \| options for blank 1 …` | pipe | individual / shared |
| `correct_the_mistake` | `wrong sentence \| correct sentence (alternatives with /)` | pipe | individual / shared |
| `find_the_mistake` | `sentence with the mistake \| corrected sentence` (the mistake must be a word in the first sentence; a missing word is refused) | pipe | individual |
| `sentence_builder` | `correct sentence (/ alternatives) \| extra words, comma-separated \| prompt` | pipe | individual |
| `odd_one_out` | `word \| word \| *odd word \| word \| why: explanation (optional)` — item `{ options (3–6), correctIndex, explanation? }` | pipe | individual |
| `word_formation` | `sentence with ___ \| BASE \| right form (/ alternatives)` — item `{ sentence, base, answer }` | pipe | individual |
| `rephrase` | `first sentence \| KEYWORD \| second sentence with ___ \| words for the gap (/ alternatives; each must contain the key word)` — item `{ original, keyword, sentence, answer }` | pipe | individual |
| `dialogue_path` | step: `[#key] [scene: text \|] Speaker: line \| *best reply => reaction \| ~ok reply => reaction \| poor reply => reaction -> key \| tip: why` (2–4 replies, at least one `*`; `=> reaction`, `-> key` and `tip:` optional); ending: `[#key] end good \| Title \| what happens` (`ok`, `poor`) — items `{ key?, scene?, speaker, line, choices: [{ text, quality: best/ok/poor, reaction?, go? }], tip? }` / `{ key?, ending, title, line }`. A jump goes only forward to an existing `#key` (else refused). Homework / tests: the steps in order, graded best reply = right. Recordings: see «Recordings» (`choice` for a reaction) | pipe | individual |
| `complete_chat` | `Name: message / You: message / Name: message \| *right reply \| wrong \| wrong` or `… \| write: the reply (/ alternatives)` — item `{ chat: [{ name, text, me? }], options + correctIndex }` or `{ chat, answer }` | pipe | individual |
| `label_it` | `word (/ alternatives) \| x, y (the point in % from the top-left corner) \| new (starts a new picture, optional) \| type (optional) \| extra: word, word (optional)` — item `{ text, x, y, new_picture?, image_url?, type?, extras? }`; picture, `type` and `extras` on a picture's first point; the picture: see «Pictures» | pipe | individual |
| `translate_it` | `sentence in the students' language \| English (/ alternatives) \| extra: word, word (optional) \| type (optional) \| note for the teacher (optional)` — item `{ source: { "uk": "…" }, text, extras?, tiles?: false, note? }` | pipe | individual |
| `listen_type` | `phrase as heard (/ alternatives) \| tiles: extra, words (optional) \| note for the recording (optional)` — recordings: see «Recordings» | pipe | individual |
| `listen_quiz` | `question \| *right \| wrong \| wrong` (2–6 options, the right one marked `*`); a line that starts a new recording begins with `script: Name: line / Name: line \|` — the next lines are questions about the same recording. Recordings: see «Recordings» | pipe | individual |
| `listen_choose` | `phrase heard \| look-alike \| look-alike` (the phrase is the right option) or `phrase heard \| *right reply \| wrong reply` (2–6 options). Recordings: see «Recordings» | pipe | individual |
| `listen_match` | `what the recording says` or `what it says \| what students match it with` — one line per recording, 3–8 per activity. Recordings: see «Recordings» | pipe | individual |
| `use_the_word` | `word or phrase \| task` — students answer the task aloud using the word; no scoring. Word Cards (`front, back`) are only for flashcards (word → meaning) | pipe | individual |
| `true_false` | `statement \| T` or `statement \| F` | dash | individual / vote |
| `swipe_battle` | `word \| translation` or a single statement | pipe | individual |
| `speed_match` | `front, back` | comma | individual |
| `word_cards` | `front, back` | comma | individual |
| `story_builder` | a target word | comma | shared |
| `talk_time` | a speaking prompt | comma | shared |
| `speaking_challenge` | a word | comma | shared |
| `speed_debate`, `debate_roulette` | a statement / topic | comma | shared |
| `roleplay_quest` | `Role \| Description \| Secret goal` | pipe | shared |
| `hidden_role` | `Role \| Description \| Secret goal \| isSpy (true/false) \| constraints; …` | pipe | shared |
| `mission_briefing` | `Player label \| Briefing \| constraints; …` | pipe | shared |
| `drama_event` | `eventType \| card text` | pipe | shared |
| `taboo` | `Word \| forbidden 1, forbidden 2, …` | pipe | shared |
| `elevator_pitch` | `Topic \| Context (optional)` | pipe | shared |
| `jigsaw_reading` | `Title \| Text` | pipe | shared |
| `predict_verify` | `Headline \| Full text` | pipe | shared |
| `case_study` | first line `case: Title \| situation \| fact: … \| fact: … \| role: You are …` (once, first), then 2–6 stages `Title \| task \| phrases: a; b; c \| info: … \| info: … \| tip: for the teacher` — items `{ kind: 'case', title, situation, facts?, role? }` / `{ kind: 'stage', title, task, phrases?, info?, tip? }`. `info:` (up to 6) = facts for that stage only: students see them while the stage is open, folded later — put a fact there rather than in the case when only one stage needs it. Refused without exactly one case first and 2–6 stages. Not scored, live lessons only (not in homework / tests); the tip never reaches students | pipe | shared |

The first mode listed is the default.

**With `items`:**

| mechanic | item | mode |
|---|---|---|
| `content_block:reading` | `{ "text": "…", "discussionQuestions": ["…"], "trueFalseCards": [{ "statement": "…", "isTrue": true }] }`. Fields you leave out get the editor's empty values. | individual / shared |
| `content_block:video` | `{ "videoUrl": "https://youtube.com/…", "videoStart": "0:30", "videoEnd": "", "discussionQuestions": [] }` | individual / shared |
| `multiple_choice` | `{ "question": "…", "options": ["a", "b", "c"], "correctIndex": 1 }` (2–6 options, index from 0) | individual / vote |
| `listen_choose` | `{ "text": "phrase heard", "options": ["…", "…"], "correctIndex": 0, "question": "optional" }` | individual |
| `listen_quiz` | `{ "question": "…", "options": ["a", "b"], "correctIndex": 0, "script": "Assistant: …\nCustomer: …" }` — `script` (≤ 3000) only on the first question of each recording | individual |
| `word_bank` | `{ "text": "I ___ tea and ___ coffee.", "blanks": [{ "answer": "like" }, { "answer": "hate" }], "wordBank": ["like", "hate", "love"] }` | individual / shared |
| `sorting` | one item per category: `{ "name": "Verbs", "blocks": ["run", "eat"] }` | individual / shared |
| `sequence` | one item per step, in the right order: `{ "text": "First, …" }` | individual / shared |
| `lesson_board` | no `lines` / `items`; at most one per lesson | shared |

An item object can also carry `"item_code"` / `"cluster_code"`. They are
stored in their own columns, like the `{A7 G3}` tag.

**Answer length.** In an activity with options (Multiple Choice, Word
Choice, Complete the Chat, Dialogue Path, Listening Quiz, Listen &
Choose), a warning «The right answer is the longest option in N of M
questions…» comes when the right option is the only longest one in 60 % or
more of its questions (3 questions or more): students would pick the
longest. Make some wrong options as long or longer, then send it again.

## Answers

**Created** (`201`):

```json
{ "ok": true, "lesson_id": "…", "edit_path": "/tutor/lessons/…/edit",
  "edit_url": "https://www.edugine.app/tutor/lessons/…/edit", "warnings": [] }
```

**Dry run** (`200`):

```json
{ "ok": true, "dry_run": true,
  "lesson": { "title": "…", "level": "B1", "map_codes": [],
              "activities": [{ "title": "…", "mechanic": "fill_the_gap", "mode": "individual", "items": 2 }] },
  "warnings": [] }
```

**Errors** (`400`): every problem is listed and **nothing is written**:

```json
{ "ok": false, "errors": [
  { "activity": 2, "line": 3, "message": "Could not read this line in the mechanic's format." },
  { "activity": 4, "item": 1, "message": "\"correctIndex\" must point at one of the options (0-based)." },
  { "message": "Unknown map code: Z9." }
] }
```

Activities, lines and items are numbered from 1. An error without
`activity` is about the lesson itself.

**Other statuses:**

- `401`: missing, malformed or revoked key;
- `413`: body over 512 KB;
- `500`: the save failed and nothing was written.

## Editing existing lessons (096)

Admin key only. You can read and edit only the key owner's own lessons.

| Request | Does |
|---|---|
| `GET /api/lessons` | lists your lessons: `id`, `title`, `level`, `visibility`, `student_test`, `cover_image_url`, `updated_at` |
| `GET /api/lessons/<id>` | returns the lesson in the same JSON format, and each activity has its `"id"` |
| `PUT /api/lessons/<id>` | replaces the lesson from that JSON; `dry_run` works as for import |

Images are read-only here: the export has the lesson's `cover_image_url` and,
for simulations (Hidden Role, Mission Briefing, Drama Event, Roleplay Quest),
each activity's `scene_image_url` (`null` = no picture yet). They are uploaded
in the editor or with `PUT /api/lessons/<id>/image` (below); PUT of the
lesson ignores both, so sending the export back keeps the images.

### Images (admin key)

`PUT /api/lessons/<id>/image` with `{ "target": "cover", "image": "<base64>" }`
sets the lesson's cover; `"target": "<activity id>"` sets that simulation
activity's scene image (Hidden Role, Mission Briefing, Drama Event, Roleplay
Quest only). The image must already be compressed: WebP or JPEG, at most
380 KB (a cover at 1280 px WebP q75 is ~40–80 KB, a scene at 1920 px
~80–150 KB); PNG is refused. Each call stores a new file in the
`lesson-images` bucket (nothing is overwritten) and answers with its `url`.
A scene image belongs to the activity's set, so every lesson using that set
shows it — the response lists them in `used_in`. `"dry_run": true` checks
everything and writes nothing.

### Lesson Board pictures (admin key)

`PUT /api/lessons/<id>/image` with `{ "target": "<lesson_board activity id>", "image": "<base64 WebP / JPEG>" }`
puts the picture on the lesson's **prepared board** — the board every live
session starts from (what the class draws is still never saved). Options:

- `"board": "replace"` (default) — the board becomes only this picture;
  `"add"` — the picture goes under what is already there (a second picture
  for the same board).
- `"locked": true` (default) — the picture can't be moved by accident while
  the class draws on it; the teacher can unlock it on the board.

The picture is stored in the `lesson-board-images` bucket (like the board
editor's own uploads) and placed at most 1600 units wide; the board zooms
to fit when it opens. Every lesson using that board set changes (`used_in`).
`"dry_run": true` checks it (size, type, the board) and writes nothing.
File names in the owner's Drive folder: `B01 Title LEVEL.png` (a second
picture for the same board: `B02 …`), next to covers `Title LEVEL.png`
and scenes `S01 Title LEVEL.png`.

```bash
curl -H "Authorization: Bearer egk_…" https://www.edugine.app/api/lessons/<id> > lesson.json
# edit lesson.json, then:
curl -X PUT "https://www.edugine.app/api/lessons/<id>?dry_run=true" \
  -H "Authorization: Bearer egk_…" -H "Content-Type: application/json" --data @lesson.json
```

What PUT does with the activity list:

- **An activity with `"id"`** is updated in place, keeping its settings
  (instructions, timer, swipe labels). Its title, mode and position come from
  the JSON. Its items are **replaced** by the JSON's `items` / `lines`.
  A `lesson_board` with an `"id"` keeps its drawing.
- **An activity without `"id"`** is a new activity.
- **An activity left out** is unlinked from the lesson. Its content set stays in
  *My Activities* and is not deleted.
- **An activity also used in another lesson**, or the same `"id"` twice, is
  saved as a **new copy** for this lesson, with a warning. The other lesson
  keeps its version, and the copy's settings (instructions, timer) start empty.
- The order in the JSON becomes the lesson's order.
- The export gives each activity the mode the editor shows. Some old rows
  store a mode the mechanic can't run in, and the export corrects it.
- Empty content that exists in old lessons is a warning, not an error: a
  video with no link, a reading with no text, an empty sorting category or
  sequence step.
- `"map_codes"` left out keeps the lesson's codes; `[]` clears them.
- `"vocabulary"` left out keeps the lesson's words; `[]` clears them. The
  export always includes it.
- `"vocabulary_after"` left out keeps the lesson's setting. The export
  includes it (once migration 115 ran).
- `"student_pitch"` left out keeps the lesson's pitch; `null` or `{}` clears
  it. The export includes it (once migration 123 ran).

Every mechanic also takes `items`, the shape the export returns. `lines` work
too for the mechanics that have a line format.

Refused:

- `409`: a **student test** lesson (`/test/…`). Students' answers and maps
  depend on its items, so it is edited only in the lesson editor; the API
  can only add to it (see «Student tests: append only»).
- `400`: an `"id"` that is not an activity of this lesson.
- `404`: not the key owner's lesson.

As with import, everything is checked first. The change is one transaction
(`update_lesson()`), so either all of it is saved or nothing.

### Recordings (admin key, 138)

A Listen & Type, Listen & Choose, Listen & Match or Listening Quiz item's recording: `PUT /api/lessons/<id>/audio` with
`{ "activity": "<activity id>", "item": 3, … }` (`item` counts from 1, in
the activity's order) and one of:

- `"drive": "<Google Drive link or file id>"` — the server downloads the
  file; it must be shared **Anyone with the link** (Viewer). MP3 / M4A up
  to 3 MB. This is the usual way: the owner records the script and puts the
  files in Google Drive.
- `"audio": "<base64>"` — MP3 / M4A up to 380 KB.
- `"clear": true` — removes the recording.

Each call stores a new file in the `lesson-audio` bucket and sets the
item's `audio_url` in place: every lesson using the activity gets it
(`used_in`). Allowed on student tests too (a recording doesn't change the
answer). `"dry_run": true` checks the request without downloading.
**Dialogue Path:** `{ "activity": "<activity id>", "item": 3, "audio": "…" }`
records step 3's line (the speaker); add `"choice": 2` to record the reaction
to reply 2 instead. Endings take no recording. The line plays by itself when
the step opens (live and homework); a reaction plays when it appears (live).
**Pictures** (Listening Quiz, Listen & Choose, Label It): `PUT /api/lessons/<id>/image`
with `{ "target": "<activity id>", "item": 2, "image": "<base64 WebP / JPEG>" }`
sets `image_url` on that item (Listening Quiz: on the first question of its
recording — the picture shows with all its questions; Label It: on the
first point of that point's picture — name any point). Optional, except
for Label It, which needs its picture.

**Listening Quiz:** name any question of the recording (usually its first,
the one with the script): the URL is set on every question of that
recording (`items_set` in the answer). Claude voices the script with
ElevenLabs: each character gets one voice for the whole dialogue (never
two characters with the same voice); every line is voiced in its
character's voice, and the lines are joined
with ffmpeg (0.4 s pause) and sends the MP3 as `"audio"`.
`audio_url` is part of the item, so an export → PUT with `items` keeps it;
**a PUT with `lines` drops the recordings** — send them again.

**Recording script.** When Claude writes a lesson with Listen & Type, it
hands the owner a script: per activity, numbered phrases with the voice
note, and the file names to use, `A<activity number>-<item number>.mp3`
(e.g. `A3-01.mp3`), in a Drive folder named after the lesson. Then it
reads the folder, matches the files by name and sets them with `"drive"`.

## Editing one activity in place (101, 102)

Use this to correct content: a typo, a missing video link, discussion
questions, an empty category. Admin key only; the key owner's own activities
only. The activity `"id"` is the one `GET /api/lessons/<id>` returns.

| Request | Does |
|---|---|
| `GET /api/sets/<id>` | the activity (`mechanic`, `title`, `description`, `items`; simulations also `scene_image_url`) and `used_in`: every lesson that uses it |
| `PUT /api/sets/<id>` | replaces its title, items and/or description **in place**; `dry_run` works as for import — with `"keep_ids": true` and exactly as many items as it has, each item is rewritten where it is, so item ids stay (homework answers and resumes point at them; use it for wording fixes in sets students already used) |
| `DELETE /api/sets/<id>` | deletes an activity **no lesson uses any more** (e.g. one left in *My Activities* after a lesson PUT replaced it); used in a lesson → 409 with `used_in`; `?dry_run=true` checks only |

```bash
curl -H "Authorization: Bearer egk_…" https://www.edugine.app/api/sets/<id> > set.json
# edit "activity" in set.json, send it back as the body:
curl -X PUT "https://www.edugine.app/api/sets/<id>?dry_run=true" \
  -H "Authorization: Bearer egk_…" -H "Content-Type: application/json" \
  -d '{"title": "…", "items": [ … ]}'
```

- **Not copied.** Unlike `PUT /api/lessons/<id>`, an activity used by several
  lessons changes in all of them. The response's `used_in` lists them —
  check it in the dry run.
- Body: `items` (the export's shape) or `lines` (+ `separator`, `correct`),
  `title` and `description` — each left out = kept. `mechanic` may be sent
  but can't change. `{"description": "…"}` alone changes only the text.
- `description` (102) is the activity's own text; what it means depends on
  the mechanic (max 10,000 characters, `""` or `null` clears it):

  | Mechanic | `description` is |
  |---|---|
  | Speed Debate, Debate Roulette, Elevator Pitch | shared useful phrases, one per line (a statement's own `usefulPhrases` win) |
  | Roleplay Quest, Hidden Role, Mission Briefing, Drama Event | the scenario everyone sees |
  | Jigsaw Reading | the discussion questions |
  | Story Builder | the story prompt |
  | other mechanics | whatever their editor keeps there (Predict & Verify stores its mode + questions in its own format): GET it first and keep the format |

- `swipe_labels` (Swipe Battle only): `{ "left": "Myth", "right": "Fact" }`
  — what swiping left / right means on every card (≤ 40 characters each; a
  side left out or `""` = the default Wrong / Correct). Can be sent alone.
  GET shows the current labels. A new Swipe Battle from the import starts
  with the defaults: set its labels with this PUT right after.
- Settings (instructions, timer), mode and position in lessons are kept.
- A Reading / Video activity has exactly one item.
- Refused: `409` if any lesson using it is a student test; `400` for a
  Lesson Board (no content) or invalid items; `404` for someone else's.
- One transaction (`update_set()`, 101; description and kept items: 102): all or nothing.

## Student tests: append only (120)

`PUT` refuses student tests (`/test/…`, e.g. **My English Map**): students
may be in the middle of one, and their answers and maps point at its items.
One thing is allowed through the API: **adding**. Nothing already in the test
changes or is deleted.

`POST /api/lessons/<id>/test-append` (admin key, own lessons, `dry_run` as
for import):

```json
{
  "append_items": [
    { "id": "<activity id from GET>", "lines": "Not only **did she finish** (she / finish) it. {C1 G17}" }
  ],
  "add_activities": [
    { "mechanic": "content_block:reading", "title": "Текст C1", "items": [{ "text": "…" }] },
    { "mechanic": "true_false", "title": "Читання C1: True / False", "lines": "… | T {C13 R2}\n… | F {C13 R2}" }
  ]
}
```

- `append_items`: lines (or `items`) added **after the last item** of an
  existing activity. Not for a Reading / Video block or a Lesson Board (one
  item each), nor for an activity another lesson also uses.
- `add_activities`: new activities **after the last one**, in the import
  format.
- Item tags `{CODE CLUSTER}` as in the bulk import. A code already in the
  test is refused (several True / False statements under one code in the
  same new activity are one item, like A30). A code the map doesn't know
  yet (`map_items`) is a warning: the adaptive test skips that item until a
  migration adds the code.
- The adaptive test shows above a question the nearest Reading block before
  it, so a new text goes in `add_activities` before its questions, and items
  for other topics go into existing activities, not after the text.
- Refused: `409` for a lesson that is not a student test (use `PUT`), `400`
  for invalid lines, a repeated code or a wrong `id`, `404` for someone
  else's. One transaction (`append_student_test()`, 120).

## Watch again videos (owner, 2026-12-29)

An exercise made from a video («listen again and complete») can carry the
video: students get a folded «▶ Watch again» above the task — live and in
homework (`lesson_activities.config.videoUrl`, `lib/mechanics/activity-video.ts`).
Not for Reading / Video (its video is its content; during its discussion
students get «Watch again» by themselves) or the Lesson Board. YouTube only.

`PUT /api/lessons/<id>/activity-video` with
`{ "videos": { "<activity id>": "https://youtu.be/…" }, "dry_run": true }`
(`null` or `""` removes it); own lessons, not student tests, all or nothing.
The export (`GET /api/lessons/<id>`) shows `video_url` on such activities;
the import and `PUT /api/lessons/<id>` keep it (an activity updated in
place keeps its settings). In the editor: the activity's Settings →
«Video to watch again».

## Activity map codes (127, admins only)

An activity can carry **one competency-map code** — a skill `G11.3` or a
topic `G11` — the skill its live results update on a signed-in student's
map (plan stage 8, rules in `src/lib/map/practice.ts`). Only activities with
a score per student can carry one: Fill the Gap, Correct the Mistake,
Sentence Builder (they count as *writing*), Word Choice, Find the Mistake,
Speed Match, True/False, Swipe Battle, Multiple Choice, Word Bank, Sorting
(*recognising*). Speaking and writing skills (`F…`, `W…`) are refused: the
tutor judges them. The code belongs to the activity (content set), so a set
used in several lessons has one code everywhere.

- **Read:** `GET /api/lessons/<id>` shows `"map_code"` on every activity that
  can carry one (`null` = none). `PUT /api/lessons/<id>` ignores it; a
  copy-on-write copy starts without a code.
- **Write:** `PUT /api/lessons/<id>/activity-codes`

```json
{ "codes": { "<activity id>": "G11.3", "<another id>": null }, "dry_run": true }
```

  All or nothing (an unknown id or code, an unscored mechanic, F / W → 400,
  nothing saved). The answer lists every activity with its code (`"n/a"` =
  can't carry one) and warns when a set is also in another lesson. Student
  tests are refused (409). In the editor: the small «+ map» chip on each
  activity card (admins only).

## Programs (no migration)

The key owner's own programs, the same tables the editor writes
(`programs`, `program_modules`, `program_lessons`). Admin key only.

- `GET /api/programs` — `{ programs: [{ id, title, visibility, updated_at, modules, lessons }] }` (counts).
- `GET /api/programs/<id>` — the program as it is edited:

```json
{
  "title": "Life Happens in English: B1",
  "description": "…",
  "visibility": "private",
  "modules": [
    { "id": "…", "title": "Module 1: …", "lessons": [{ "id": "…", "title": "…" }] }
  ],
  "lessons": [{ "id": "…", "title": "…" }]
}
```

  `lessons` at the top = lessons in no module.
- `POST /api/programs` — create: `title` (required), `description`,
  `visibility` (`private` default / `unlisted` / `public`), `modules`
  `[{ title, lessons: [lesson ids] }]`, `lessons` `[ids]`. Answers
  `{ program_id }`.
- `PUT /api/programs/<id>` — any part left out is kept. `modules` given =
  the program's modules become exactly these, in this order: one with `id`
  is kept (renamed, moved), one without is new, one left out is deleted.
  Lessons not listed anywhere leave the program (the lesson itself is not
  touched). Answers with the program as `GET` shows it. To add new lessons
  to a module: `GET`, add the ids to that module's `lessons`, `PUT` back
  (a lesson may be an id or `{ id, … }` as the export gives it).
- Both take `"dry_run": true` / `?dry_run=true`.
- Refused: a lesson that isn't the key owner's, a homework lesson (it goes
  with its lesson), a lesson listed twice (a lesson sits in a program once),
  a module id from another program. Limits: title 200, description 2000,
  module title 120, 60 modules, 400 lessons.
- Not one transaction: the steps are safe to repeat, so a PUT that failed
  half-way is fixed by sending it again.
- Code: pure `lib/lesson-import/program-core.ts` (tested), writes
  `program-server.ts`, routes `app/api/programs/`.

## How it is built

- `src/lib/lesson-import/core.ts`: pure validation, which turns the JSON into
  a plan. It uses the same `parseLine` and `parseBulkText` as the editor's
  bulk import, the registry's `validateItem` plus a few extra checks, and the
  same mode rules as the lesson editor. Tests: `core.test.ts`.
- `src/lib/lesson-import/server.ts`: checks the key, then writes through
  `import_lesson()` (migration 095), so the lesson, content sets, items and
  activities are saved in one transaction.
- `src/app/api/import/lesson/route.ts`, `src/app/api/lessons/…`: the endpoints
  (shared key check and body limits in `lib/lesson-import/http.ts`).
  `src/lib/actions/lesson-import.ts`: keys and the file button.

## Word recordings (lesson vocabulary)

Every lesson word has a 🔊 button (live lesson's Lesson words window, «Матеріали уроку», My Vocabulary).
It plays the word's own recording when there is one, else the browser's English voice.

Set a word's recording (admin key, own lessons):

```
PUT /api/lessons/<id>/audio
{ "word": "plot", "audio": "<base64 MP3 / M4A>" }      // or "drive": "<link>", or "clear": true
```

- The word is matched case ignored; `"dry_run": true` checks without saving.
- Stored as `vocabulary[].audio_url` (lesson-audio bucket; any other URL is dropped).
- Saving the vocabulary again (editor, import, `PUT /api/lessons/<id>`) keeps each word's recording when the entry comes without `audio_url`. Renaming a word drops it.
