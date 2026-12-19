-- ============================================================
-- Edugine — Competency map: set D, wave 2 (126)
-- Run manually in Supabase SQL Editor, after 125. Safe to re-run: every
-- insert upserts; nothing is deleted, no table or setting changes.
-- ============================================================
-- 45 new map items D87–D131 (docs/karta/bank.md, «My English Map: Topic
-- Check», «Хвиля 2») for the star map's «Перевірити» button: R1 and G8,
-- the skills no item checked yet (G8.4, G9.5, G10.1, G10.8–10, G11.5, L2.6,
-- L2.8) and every skill of the C1 topics the test checks (G17–G19, L7, L8,
-- R2). Existing items keep their positions; only these rows are new.
-- 119 stays the full reference seed; 124 + 126 add set D.

INSERT INTO map_items (item_code, cluster_code, node_code, kind, position) VALUES
  ('D92', 'G8', 'G8.3', 'production', 160),
  ('D96', 'G8', 'G8.4', 'production', 161),
  ('D98', 'G10', 'G10.1', 'production', 162),
  ('D101', 'G10', 'G10.10', 'production', 163),
  ('D104', 'L2', 'L2.8', 'production', 164),
  ('D105', 'G17', 'G17.3', 'production', 165),
  ('D109', 'G18', 'G18.3', 'production', 166),
  ('D112', 'G18', 'G18.2', 'production', 167),
  ('D114', 'G19', 'G19.3', 'production', 168),
  ('D117', 'G19', 'G19.2', 'production', 169),
  ('D118', 'L7', 'L7.2', 'production', 170),
  ('D121', 'L7', 'L7.3', 'production', 171),
  ('D123', 'L8', 'L8.4', 'production', 172),
  ('D125', 'L8', 'L8.1', 'production', 173),
  ('D94', 'G8', 'G8.1', 'production', 174),
  ('D97', 'G9', 'G9.5', 'production', 175),
  ('D100', 'G10', 'G10.9', 'production', 176),
  ('D107', 'G17', 'G17.1', 'production', 177),
  ('D111', 'G18', 'G18.1', 'production', 178),
  ('D115', 'G19', 'G19.5', 'production', 179),
  ('D93', 'G8', 'G8.5', 'recognition', 180),
  ('D95', 'G8', 'G8.2', 'recognition', 181),
  ('D99', 'G10', 'G10.8', 'recognition', 182),
  ('D102', 'G11', 'G11.5', 'recognition', 183),
  ('D103', 'L2', 'L2.6', 'recognition', 184),
  ('D106', 'G17', 'G17.4', 'recognition', 185),
  ('D108', 'G17', 'G17.2', 'recognition', 186),
  ('D110', 'G18', 'G18.4', 'recognition', 187),
  ('D113', 'G19', 'G19.1', 'recognition', 188),
  ('D116', 'G19', 'G19.4', 'recognition', 189),
  ('D119', 'L7', 'L7.4', 'recognition', 190),
  ('D120', 'L7', 'L7.5', 'recognition', 191),
  ('D122', 'L8', 'L8.2', 'recognition', 192),
  ('D124', 'L8', 'L8.5', 'recognition', 193),
  ('D126', 'L8', 'L8.3', 'recognition', 194),
  ('D87', 'R1', 'R1.1', 'recognition', 195),
  ('D90', 'R1', 'R1.4', 'recognition', 196),
  ('D88', 'R1', 'R1.2', 'production', 197),
  ('D91', 'R1', 'R1.5', 'production', 198),
  ('D89', 'R1', 'R1.3', 'recognition', 199),
  ('D127', 'R2', 'R2.4', 'recognition', 200),
  ('D129', 'R2', 'R2.2', 'recognition', 201),
  ('D130', 'R2', 'R2.3', 'production', 202),
  ('D131', 'R2', 'R2.4', 'production', 203),
  ('D128', 'R2', 'R2.1', 'recognition', 204)
ON CONFLICT (item_code) DO UPDATE SET cluster_code = EXCLUDED.cluster_code, node_code = EXCLUDED.node_code,
  kind = EXCLUDED.kind, position = EXCLUDED.position;
