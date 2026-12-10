-- 005: vínculo de setor, máquina padrão e peça à cronoanálise
ALTER TABLE stages ADD COLUMN IF NOT EXISTS sector text;
ALTER TABLE stages ADD COLUMN IF NOT EXISTS default_machine text;
ALTER TABLE time_studies ADD COLUMN IF NOT EXISTS part_id uuid REFERENCES parts(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_time_studies_part_id ON time_studies(part_id);
