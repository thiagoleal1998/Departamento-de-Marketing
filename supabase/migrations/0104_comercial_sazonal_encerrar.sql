-- =====================================================================
-- 0104 — Comercial: encerrar (desativar) um período sazonal de uma vez.
-- Período encerrado deixa de aparecer nos produtos e de ser sincronizado;
-- pode ser reativado. Escrita só pelo servidor, como na 0083.
-- Pode rodar mais de uma vez.
-- =====================================================================

alter table comercial_sazonal_sync add column if not exists encerrado_em timestamptz;
alter table comercial_sazonal_sync add column if not exists encerrado_por uuid references profiles (id) on delete set null;
