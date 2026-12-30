# Gestão da Rede de Igrejas — PWA Agêntico

Aplicativo web progressivo (**PWA mobile-first**) em **pt-BR** para coleta de relatórios **semestrais** (e check-ins **mensais** opcionais), acompanhamento de saúde da rede, exportação de planilhas, automação agendada e assistente RAG híbrido.

## Principais Recursos

- **Portal do Pastor Local (`/#/report`):** Wizard rápido em 4 passos (Membresia/Células, Encontros/Batismos, Capacitação e Alvos) com seletores de status que evitam texto livre em campos numéricos.
- **Painel da Igreja Central (`/#/admin`):** Consolidado em tempo real, soma de alvos, semáforo de saúde (Verde / Amarelo / Vermelho), filtros, modal de detalhe e exportação **XLSX** / **CSV (UTF-8 com BOM)**.
- **Assistente da Igreja (`/#/assistant`):** Chat RAG híbrido com filtros de contexto (`Relatórios`, `Bíblia`, `Estudos`, `Músicas/Cifras`, `Atas`), biblioteca com upload e **citações obrigatórias de fontes**.
- **Automação (`automation/`):** Scripts de lembrete para igrejas pendentes (Resend / Evolution API / Z-API) e resumo executivo de saúde (Markdown + HTML), além de alternativa em Google Apps Script.
- **Banco de Dados (`supabase/`):** Schema PostgreSQL + RLS estrito por `church_id` + `pgvector(768)` + RPCs determinísticas (`get_period_summary`, `list_missing_reports`, `compare_church_health`) + Edge Function `church-assistant`.

## Como rodar localmente

```bash
npm install
npm run dev
```

Para validar TypeScript e gerar o build de produção:

```bash
npm run build
```

> Os relatórios iniciam **zerados** (apenas as 12 igrejas cadastradas e todos os títulos de colunas prontos para nova coleta).

## Configurar Supabase

1. Crie um projeto no Supabase e execute no SQL Editor, nesta ordem:
   - `supabase/schema.sql`
   - `supabase/rag_tools.sql`
   - `supabase/seed.sql`
2. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Publique a Edge Function `supabase/functions/church-assistant/` e configure o Secret `GEMINI_API_KEY` no painel do Supabase.
4. Para indexar documentos locais na base vetorial:
   ```bash
   GEMINI_API_KEY=... SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
     npm run rag:ingest -- --dir ./docs --category estudo
   ```

## Deploy no GitHub Pages e Automação

- **`.github/workflows/deploy.yml`:** build e publicação automática no GitHub Pages (configure `Settings → Pages → Source: GitHub Actions`). Adicione os Secrets `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` quando conectar o Supabase.
- **`.github/workflows/monthly-automation.yml`:** executa todo dia 5 às 09:00 BRT (e permite execução manual em `dry_run: true`). Configure os Secrets listados no próprio arquivo (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_BASE_URL`, `RESEND_API_KEY`, etc.).

### Testar automação em modo simulação (dry-run)

```bash
DRY_RUN=true npm run automation:reminder
DRY_RUN=true npm run automation:summary
```

Os arquivos gerados ficam em `automation/out/` (ignorado pelo Git).
