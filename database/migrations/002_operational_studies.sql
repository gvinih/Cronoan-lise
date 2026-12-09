-- Extensão compatível para cronoanálise operacional independente de etapa/fluxograma.
BEGIN;
ALTER TABLE time_studies ALTER COLUMN stage_part_id DROP NOT NULL;
ALTER TABLE time_studies ADD COLUMN IF NOT EXISTS part_code text;
ALTER TABLE time_studies ADD COLUMN IF NOT EXISTS machine text;
ALTER TABLE time_studies ADD COLUMN IF NOT EXISTS operator_name text;
ALTER TABLE time_studies ADD COLUMN IF NOT EXISTS analyst_name text;
COMMIT;
