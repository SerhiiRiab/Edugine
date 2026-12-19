# Фото для лендінгу — промпти (2026-12-19)

Лендінг (`src/app/page.tsx`) уже виглядає завершеним на скриншотах платформи.
Фото додають «живих людей». Стиль — **v7 з `visual-style-guide.md`**
(cinematic realistic lifestyle, трохи холодна нейтральна гама, без тексту).

**Як додати фото.** Зберегти у `public/landing/<назва>.webp` (до ~300 КБ,
ширина 1600 px) і вписати шлях у `LANDING_PHOTOS`
(`src/components/marketing/landing-photo.tsx`). Слот без фото не
показується. Або просто надіслати фото Claude, він сам вставить.

Краще за все — **справжні фото englobal** (викладачі, уроки, учні, зі
згодою людей на фото). Згенеровані — поки справжніх немає.

| Слот | Файл | Де на сторінці | Формат |
|---|---|---|---|
| hero | `hero.webp` | на розі карти в першому екрані | вертикальне 4:5 |
| student | `student.webp` | великий блок у стрічці фото | 16:10 |
| group | `group.webp` | стрічка фото | квадрат 1:1 |
| words | `words.webp` | стрічка фото | квадрат 1:1 |
| teacher | `teacher.webp` | біля скриншота уроку в блоці викладачів | квадрат 1:1 |

Стрічка фото з'являється, коли є хоча б одне з student / group / words.

---

## Як складати промпт

Спершу вставити STYLE BLOCK — COVER з `visual-style-guide.md` без змін (для
двох і більше людей — заміна, як там описано). Далі додати `Scene:` і
`Format:` нижче. На екрані ноутбука чи телефона не повинно бути читабельного
тексту. Інтерфейс — лише розмиті кольорові плями у фіолетово-синій гамі
сайту.

### 1. hero — дорослий учень на онлайн-уроці

```
Scene: A woman in her early thirties with shoulder-length dark hair, light grey knit sweater, sitting at a wooden table by a large window in a calm, minimal apartment in the morning. She wears small wireless earbuds and laughs naturally while talking to someone on her laptop during an online English lesson; one hand mid-gesture, a mug of tea beside the laptop. The laptop screen faces away from the camera or is softly out of focus. Clean background: a plant, a bookshelf softly blurred.
Format: vertical 4:5, one clear focal point on her face and gesture, readable as a small image.
```

### 2. student — учень після роботи

```
Scene: A man in his late twenties with a short beard and round glasses, navy overshirt over a white T-shirt, sitting on a sofa in a modern living room in the early evening, laptop on his knees. He leans slightly towards the screen, concentrating and then smiling as he answers a question in an online lesson. Soft window light mixed with a warm floor lamp, but overall neutral cool grading. Screen content is a soft violet-blue blur, no readable text.
Format: wide 16:10, poster-worthy composition with one clear focal point.
```

### 3. group — маленька група онлайн

```
Scene: Over-the-shoulder view of a young professional woman with curly auburn hair in a home office, her laptop showing a video call grid of four adult learners of different ages and backgrounds, all softly out of focus; she is mid-sentence, smiling and gesturing as she speaks English with the group. Desk is tidy: notebook, pen, a glass of water.
Format: square 1:1, the person in the foreground in focus, the screen soft and without readable text.
```

### 4. words — слова уроку на телефоні

```
Scene: Close, candid shot of a woman in her forties with short silver-blonde hair and a camel coat, sitting by the window of a quiet café, scrolling through a vocabulary list on her phone and quietly saying a word to herself; a cappuccino and a small notebook on the table. The phone screen shows only soft violet and white shapes, nothing readable.
Format: square 1:1, focus on her expression and the phone in her hand.
```

### 5. teacher — викладач веде урок

```
Scene: An English teacher in their early thirties with a warm, friendly face, short dark hair, wearing a simple dark green sweater and a light headset with microphone, sitting at a clean desk in a bright home studio. They look at the screen and smile encouragingly while explaining something, one hand raised as if pointing at a word. Behind them a softly blurred bookshelf and a plant; a second monitor glows with an out-of-focus violet interface.
Format: square 1:1, one clear focal point on the teacher's face and gesture.
```

---

### Якщо генератор «пливе» в серії

Вставити нагадування з `visual-style-guide.md` («Keep exactly the same
visual style as before…»).
