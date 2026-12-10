-- Vincula cada estudo diretamente à operação do fluxograma.
BEGIN;
ALTER TABLE time_studies ADD COLUMN IF NOT EXISTS stage_id uuid REFERENCES stages(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_time_studies_stage_date ON time_studies(stage_id, studied_at DESC);
COMMIT;
