-- 100: discussion questions for three video blocks that had none.
-- These sets are shared with other lessons, so they're edited in place here
-- (an edit through PUT /api/lessons/<id> would copy every shared set).
-- Only fills a block whose questions are still empty: safe to re-run, and a
-- tutor's own questions are never overwritten.

-- «Cross-cultural Negotiations in English» → Erin Meyer
UPDATE content_items
SET data = jsonb_set(data, '{discussionQuestions}', jsonb_build_array(
  'Which cultural differences does Erin Meyer describe, and which one surprised you most?',
  'Do people in your country say exactly what they mean, or do you need to read between the lines? Give an example from work.',
  'How is negative feedback given in your culture — directly or softly? Has this ever caused a misunderstanding?',
  'What would you do differently in your next negotiation with a partner from a very different culture?'
))
WHERE set_id = 'd6a064b8-b99c-491e-a1a3-a494023ec231'
  AND jsonb_array_length(CASE WHEN jsonb_typeof(data->'discussionQuestions') = 'array' THEN data->'discussionQuestions' ELSE '[]'::jsonb END) = 0;

-- «Change Management in English» → Kotter's 8 Steps
UPDATE content_items
SET data = jsonb_set(data, '{discussionQuestions}', jsonb_build_array(
  'Why does Kotter start with creating a sense of urgency? What happens to a change without it?',
  'Which of the eight steps do organisations skip most often, in your experience?',
  'Think of a change at your workplace: which steps were done well, and which were missing?',
  'What are short-term wins, and why do they matter in a long change project?'
))
WHERE set_id = 'd9dabceb-afcc-4c96-9be5-3af0b0b84a56'
  AND jsonb_array_length(CASE WHEN jsonb_typeof(data->'discussionQuestions') = 'array' THEN data->'discussionQuestions' ELSE '[]'::jsonb END) = 0;

-- «Crisis Negotiations in English» → How to Get The Truth Without Asking for it Directly
UPDATE content_items
SET data = jsonb_set(data, '{discussionQuestions}', jsonb_build_array(
  'What ways of getting information without asking directly does the speaker suggest?',
  'Why can a direct question make people defensive, especially under pressure?',
  'In a crisis negotiation, when would these techniques help — and when could they cross an ethical line?',
  'Have you ever got someone to tell you the truth without asking for it? How did you do it?'
))
WHERE set_id = 'af68c4e1-7dbe-4eaf-bc13-e2690c7bfc95'
  AND jsonb_array_length(CASE WHEN jsonb_typeof(data->'discussionQuestions') = 'array' THEN data->'discussionQuestions' ELSE '[]'::jsonb END) = 0;
