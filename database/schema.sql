-- APP Cronoanálise — esquema inicial PostgreSQL
-- Compatível com PostgreSQL gerenciado (Neon, Supabase etc.).
-- Execute este arquivo uma única vez em um banco vazio.
-- Convenções: tempos em segundos; nomes em snake_case; IDs UUID.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 0. Contas locais: senha armazenada somente como hash bcrypt.
CREATE TABLE IF NOT EXISTS app_users (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name          text NOT NULL CHECK (btrim(name) <> ''),
    email         text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);


-- 1. Cadastro-base
CREATE TABLE IF NOT EXISTS families (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code        text NOT NULL UNIQUE,
    name        text NOT NULL,
    description text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT families_code_not_blank CHECK (btrim(code) <> ''),
    CONSTRAINT families_name_not_blank CHECK (btrim(name) <> '')
);

CREATE TABLE IF NOT EXISTS parts (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id   uuid NOT NULL REFERENCES families(id) ON DELETE RESTRICT,
    code        text NOT NULL,
    name        text NOT NULL,
    variant     text,
    diameter_mm numeric(10,3),
    is_active   boolean NOT NULL DEFAULT true,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT parts_code_not_blank CHECK (btrim(code) <> ''),
    CONSTRAINT parts_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT parts_diameter_positive CHECK (diameter_mm IS NULL OR diameter_mm > 0),
    CONSTRAINT parts_family_code_unique UNIQUE (family_id, code)
);

-- 2. Fluxogramas e revisões
CREATE TABLE IF NOT EXISTS flowcharts (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id   uuid NOT NULL REFERENCES families(id) ON DELETE RESTRICT,
    code        text NOT NULL,
    name        text NOT NULL,
    description text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT flowcharts_code_not_blank CHECK (btrim(code) <> ''),
    CONSTRAINT flowcharts_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT flowcharts_family_code_unique UNIQUE (family_id, code)
);

CREATE TABLE IF NOT EXISTS flowchart_revisions (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    flowchart_id  uuid NOT NULL REFERENCES flowcharts(id) ON DELETE RESTRICT,
    revision_code text NOT NULL,
    status        text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'published', 'retired')),
    effective_from date,
    effective_to   date,
    notes          text,
    created_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT flowchart_revision_unique UNIQUE (flowchart_id, revision_code),
    CONSTRAINT flowchart_revision_dates CHECK (
        effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from
    )
);

-- 3. Etapas de cada revisão do fluxograma
CREATE TABLE IF NOT EXISTS stages (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    flowchart_revision_id uuid NOT NULL REFERENCES flowchart_revisions(id) ON DELETE RESTRICT,
    code                text NOT NULL,
    name                text NOT NULL,
    sequence_no         integer NOT NULL,
    description         text,
    sector              text,
    default_machine     text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT stages_code_not_blank CHECK (btrim(code) <> ''),
    CONSTRAINT stages_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT stages_sequence_positive CHECK (sequence_no > 0),
    CONSTRAINT stages_revision_code_unique UNIQUE (flowchart_revision_id, code),
    CONSTRAINT stages_revision_sequence_unique UNIQUE (flowchart_revision_id, sequence_no)
);

-- 4. Peças/variantes que passam por cada etapa
-- A associação permite que uma etapa tenha várias peças e uma peça apareça em várias etapas.
CREATE TABLE IF NOT EXISTS stage_parts (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_id    uuid NOT NULL REFERENCES stages(id) ON DELETE RESTRICT,
    part_id     uuid NOT NULL REFERENCES parts(id) ON DELETE RESTRICT,
    is_required boolean NOT NULL DEFAULT true,
    notes       text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT stage_parts_stage_part_unique UNIQUE (stage_id, part_id)
);

-- 5. Estudos de cronoanálise por combinação etapa + peça
CREATE TABLE IF NOT EXISTS time_studies (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_part_id      uuid NOT NULL REFERENCES stage_parts(id) ON DELETE RESTRICT,
    study_code         text,
    studied_at         timestamptz NOT NULL DEFAULT now(),
    analyst            text,
    operator_reference text,
    method             text,
    rating_factor      numeric(8,4) NOT NULL DEFAULT 1.0000,
    allowance_percent numeric(7,4) NOT NULL DEFAULT 0,
    standard_time_sec  numeric(12,4),
    part_id            uuid REFERENCES parts(id) ON DELETE RESTRICT,
    notes              text,
    status             text NOT NULL DEFAULT 'draft'
                       CHECK (status IN ('draft', 'validated', 'superseded')),
    created_at         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT time_studies_rating_positive CHECK (rating_factor > 0),
    CONSTRAINT time_studies_allowance_valid CHECK (allowance_percent >= 0 AND allowance_percent < 100),
    CONSTRAINT time_studies_standard_nonnegative CHECK (standard_time_sec IS NULL OR standard_time_sec >= 0)
);

-- 6. Observações brutas de cada estudo (uma linha por ciclo medido)
CREATE TABLE IF NOT EXISTS time_observations (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    time_study_id   uuid NOT NULL REFERENCES time_studies(id) ON DELETE CASCADE,
    observation_no  integer NOT NULL,
    observed_time_sec numeric(12,4) NOT NULL,
    observed_at     timestamptz,
    notes           text,
    CONSTRAINT time_observations_no_positive CHECK (observation_no > 0),
    CONSTRAINT time_observations_time_positive CHECK (observed_time_sec > 0),
    CONSTRAINT time_observations_study_no_unique UNIQUE (time_study_id, observation_no)
);

-- 7. Índices para consultas comuns
CREATE INDEX IF NOT EXISTS idx_parts_family_id ON parts(family_id);
CREATE INDEX IF NOT EXISTS idx_flowcharts_family_id ON flowcharts(family_id);
CREATE INDEX IF NOT EXISTS idx_revisions_flowchart_id ON flowchart_revisions(flowchart_id);
CREATE INDEX IF NOT EXISTS idx_stages_revision_sequence ON stages(flowchart_revision_id, sequence_no);
CREATE INDEX IF NOT EXISTS idx_stage_parts_part_id ON stage_parts(part_id);
CREATE INDEX IF NOT EXISTS idx_time_studies_stage_part_date ON time_studies(stage_part_id, studied_at DESC);
CREATE INDEX IF NOT EXISTS idx_time_observations_study_id ON time_observations(time_study_id);
CREATE INDEX IF NOT EXISTS idx_time_studies_part_id ON time_studies(part_id);

-- 8. Visão de apoio: resumo estatístico das observações por estudo.
-- O tempo padrão continua armazenado no estudo após validação; esta visão não o calcula automaticamente.
CREATE OR REPLACE VIEW v_time_study_summary AS
SELECT
    ts.id AS time_study_id,
    ts.stage_part_id,
    COUNT(o.id)::integer AS observation_count,
    AVG(o.observed_time_sec) AS average_observed_time_sec,
    MIN(o.observed_time_sec) AS minimum_observed_time_sec,
    MAX(o.observed_time_sec) AS maximum_observed_time_sec,
    ts.standard_time_sec,
    ts.status,
    ts.studied_at
FROM time_studies ts
LEFT JOIN time_observations o ON o.time_study_id = ts.id
GROUP BY ts.id;

COMMIT;
