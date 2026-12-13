-- 090_test_mechanics_for_tutors.sql
-- Sentence Builder and Find the Mistake now also work in live lessons, for
-- every tutor (they were student-test-only in 088). Only the descriptions
-- shown in the activity pickers change. Safe to re-run.

UPDATE mechanics
SET description = 'Build the sentence from word tiles — some tiles are extra.'
WHERE id = 'sentence_builder';

UPDATE mechanics
SET description = 'Tap the word with the mistake.'
WHERE id = 'find_the_mistake';
