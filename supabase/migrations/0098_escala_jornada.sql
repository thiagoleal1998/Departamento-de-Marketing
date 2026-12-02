-- =====================================================================
-- 0098 — Escala de feriados: jornada de trabalho de cada escalado (opcional).
-- Pode rodar mais de uma vez.
-- =====================================================================

alter table escala_feriados add column if not exists jornada_inicio time;
alter table escala_feriados add column if not exists jornada_fim time;
