-- APP Cronoanálise — parâmetros de takt, lead time e tempo padrão por operação
BEGIN;
ALTER TABLE families
  ADD COLUMN IF NOT EXISTS daily_demand numeric(14,3),
  ADD COLUMN IF NOT EXISTS available_time_sec_per_day numeric(14,3),
  ADD COLUMN IF NOT EXISTS lead_time_sec numeric(14,3);
ALTER TABLE families
  ADD CONSTRAINT families_daily_demand_positive CHECK (daily_demand IS NULL OR daily_demand > 0),
  ADD CONSTRAINT families_available_time_positive CHECK (available_time_sec_per_day IS NULL OR available_time_sec_per_day > 0),
  ADD CONSTRAINT families_lead_time_nonnegative CHECK (lead_time_sec IS NULL OR lead_time_sec >= 0);
ALTER TABLE stages
  ADD COLUMN IF NOT EXISTS standard_time_sec numeric(12,4)
  CHECK (standard_time_sec IS NULL OR standard_time_sec >= 0);
COMMIT;
