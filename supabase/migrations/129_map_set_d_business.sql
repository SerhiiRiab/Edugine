-- ============================================================
-- Edugine — Competency map: set D, wave 3, Business English (129)
-- Run manually in Supabase SQL Editor, after 128. Safe to re-run: every
-- insert upserts; nothing is deleted, no table or setting changes.
-- ============================================================
-- 20 new map items D132–D151 (docs/karta/bank.md, «My English Map: Topic
-- Check», «Хвиля 3») for the star map's «Перевірити» button: two per skill
-- of L10 (business vocabulary) and L11 (negotiations), one production and
-- one recognition each. The items are already in the Topic Check lesson
-- (appended 2026-12-20). Existing items keep their positions.
-- 128 stays the full reference seed; 129 adds these rows.

INSERT INTO map_items (item_code, cluster_code, node_code, kind, position) VALUES
  ('D132', 'L10', 'L10.1', 'production', 205),
  ('D133', 'L10', 'L10.2', 'production', 206),
  ('D134', 'L10', 'L10.3', 'production', 207),
  ('D135', 'L10', 'L10.4', 'production', 208),
  ('D136', 'L10', 'L10.5', 'production', 209),
  ('D137', 'L11', 'L11.1', 'production', 210),
  ('D138', 'L11', 'L11.2', 'production', 211),
  ('D139', 'L11', 'L11.3', 'production', 212),
  ('D140', 'L11', 'L11.4', 'production', 213),
  ('D141', 'L10', 'L10.6', 'production', 214),
  ('D142', 'L10', 'L10.1', 'recognition', 215),
  ('D143', 'L10', 'L10.2', 'recognition', 216),
  ('D144', 'L10', 'L10.3', 'recognition', 217),
  ('D145', 'L10', 'L10.4', 'recognition', 218),
  ('D146', 'L10', 'L10.5', 'recognition', 219),
  ('D147', 'L10', 'L10.6', 'recognition', 220),
  ('D148', 'L11', 'L11.1', 'recognition', 221),
  ('D149', 'L11', 'L11.2', 'recognition', 222),
  ('D150', 'L11', 'L11.3', 'recognition', 223),
  ('D151', 'L11', 'L11.4', 'recognition', 224)
ON CONFLICT (item_code) DO UPDATE SET cluster_code = EXCLUDED.cluster_code, node_code = EXCLUDED.node_code,
  kind = EXCLUDED.kind, position = EXCLUDED.position;
