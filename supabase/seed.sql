-- ============================================================================
-- Seed Inicial — Cadastro das Igrejas da Rede (sem números históricos)
-- Os relatórios em public.church_reports iniciam vazios para coleta nova.
-- Executar após supabase/schema.sql
-- ============================================================================

INSERT INTO public.churches (name, city, status, is_central)
VALUES
  ('ADORAÇÃO E FÉ', 'São Paulo / Sede', 'active', TRUE),
  ('JABOTICABAL', 'Jaboticabal - SP', 'active', FALSE),
  ('TAUBATÉ', 'Taubaté - SP', 'active', FALSE),
  ('PORTO ALEGRE', 'Porto Alegre - RS', 'active', FALSE),
  ('EMBU', 'Embu das Artes - SP', 'active', FALSE),
  ('AMPARO', 'Amparo - SP', 'active', FALSE),
  ('NOVO HAMBURGO', 'Novo Hamburgo - RS', 'active', FALSE),
  ('RECIFE', 'Recife - PE', 'active', FALSE),
  ('SÃO CAETANO', 'São Caetano do Sul - SP', 'active', FALSE),
  ('BAURU', 'Bauru - SP', 'active', FALSE),
  ('SANTO ANGELO', 'Santo Ângelo - RS', 'active', FALSE),
  ('VARGEM GRANDE', 'Vargem Grande - SP', 'active', FALSE)
ON CONFLICT (name) DO NOTHING;
