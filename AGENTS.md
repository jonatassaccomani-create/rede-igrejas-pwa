# AGENTS.md — Convenções do Projeto (Gestão da Rede de Igrejas)

Este arquivo define as regras, arquitetura, padrões de código e diretrizes de segurança que qualquer agente de IA ou desenvolvedor deve seguir neste repositório.

## 1. Visão Geral do Produto

Aplicativo web progressivo (**PWA mobile-first**) com recursos agênticos para gestão de relatórios **semestrais** (modelo atual da planilha da rede) e check-ins **mensais** opcionais de uma rede de igrejas (**igreja central + congregações filiais**).

- **Idioma da interface:** Português do Brasil (`pt-BR`), incluindo rótulos, mensagens de erro, datas, moedas (`BRL`), notificações e prompts de IA.
- **Público principal:** Pastores locais preenchendo relatórios pelo celular em **menos de 2 minutos** e liderança da igreja central acompanhando saúde da rede, exportando planilhas e consultando o assistente RAG.

## 2. Stack Tecnológica

- **Frontend:** React 18+ + Vite + TypeScript (modo `strict`) + Tailwind CSS + Lucide Icons (`lucide-react`).
- **PWA:** `vite-plugin-pwa` (Workbox, `manifest.webmanifest`, ícones e service worker com atualização automática).
- **Roteamento:** `HashRouter` (ou fallback SPA compatível com GitHub Pages para evitar 404 em rotas como `/report`, `/admin`, `/assistant`).
- **Backend Serverless:** Supabase (PostgreSQL + Auth + Storage + `pgvector` + Edge Functions em Deno).
- **Exportação de Planilhas:** Geração client-side de CSV (UTF-8 com BOM para abrir corretamente no Excel/Google Planilhas) e XLSX.
- **Automação Mensal:** Scripts em `automation/` executados via GitHub Actions (`schedule`/cron) ou compatíveis com Google Apps Script.
- **Hospedagem:** GitHub Pages (frontend estático buildado em `dist/`).

## 3. Design e Experiência (Mobile-First)

- Projetar **primeiro para telas de 360–430px**, escalando progressivamente para tablet e desktop (`sm:`, `md:`, `lg:`).
- **Botões grandes e áreas de toque generosas** (mínimo `44px` de altura / `min-h-11`).
- **Formulários curtos:** usar passos curtos (Wizard) ou cards empilhados com validação clara e valores numéricos com `inputMode="numeric"` / `inputMode="decimal"`.
- **Feedback imediato:** estados de carregamento, sucesso, vazio e erro claros em `pt-BR`.
- **Visual limpo e acolhedor:** boa legibilidade, alto contraste, paleta sóbria (ex.: azul-petróleo/índigo institucional + semáforo semântico Verde/Amarelo/Vermelho para saúde das igrejas).
- **Semáforo de Saúde:**
  - **Verde:** relatório enviado no prazo, sem queda acentuada e taxa de desligamento ≤ 8% dos membros.
  - **Amarelo:** atenção (sem encontro/batismo no semestre, atraso curto ou taxa de desligamento entre 8% e 15%).
  - **Vermelho:** crítico (relatório pendente/atrasado, queda > 15% em membros/FA's comparado ao período anterior ou desligamentos > 15% do rol).

## 4. Regras de Segurança e RBAC Multi-Igreja

- **Isolamento estrito por `church_id`:**
  - Papel `'pastor'` (filial): visualiza, cria e edita **apenas** relatórios da própria igreja (`profiles.church_id`), e não pode alterar o próprio `role` ou `church_id`.
  - Papel `'admin'` (igreja central / pastor principal): visualiza e gerencia todas as igrejas, relatórios, biblioteca RAG e exportações.
- **Zero segredos no frontend:**
  - Apenas `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (chave pública anon) podem ir para o bundle estático.
  - **Nunca** commitar ou expor `SUPABASE_SERVICE_ROLE_KEY`, chaves de API de LLM, `RESEND_API_KEY` ou tokens de WhatsApp no código do cliente. Usar variáveis de ambiente / GitHub Secrets / Supabase Edge Function Secrets.
- **Row Level Security (RLS):**
  - **Obrigatório** em todas as tabelas em `public` (`churches`, `profiles`, `church_reports`, `knowledge_documents`).
  - Usar funções auxiliares `SECURITY DEFINER` com `SET search_path = public` para evitar recursão infinita em políticas que consultam `profiles`.
- **RAG e Tool Calling Determinístico:**
  - Cálculos numéricos (somas, médias, pendências, variação percentual) **sempre** vêm de funções SQL/determinísticas — **nunca** permitir que o LLM invente ou some números de cabeça.
  - Toda resposta do assistente deve citar explicitamente as fontes utilizadas (igreja/período, título do estudo, referência bíblica ou ata).

## 5. Convenções de Dados e Código

- **Período de referência (`period_type` + `reference_date`):** no banco PostgreSQL, armazenar `reference_date` sempre como `DATE` no primeiro dia do período (`YYYY-MM-01`, garantido por `CHECK`): `2026-01-01` para `1º Semestre 2026`, `2026-07-01` para `2º Semestre 2026` (quando `period_type = 'semestral'`) ou o primeiro dia do mês (quando `period_type = 'mensal'`). Na UI e exportação, exibir `period_label` em `pt-BR`.
- **Higiene de dados nos formulários:** nunca permitir texto livre (ex.: `"Não teve"`, `"Em andamento"`) em campos numéricos. Usar enums (`encounter_type`, `course_status`) + campos numéricos estritos e notas opcionais (`goal_cells_note`, `notes`).
- **Modo Demo/Mock:** enquanto o Supabase não estiver plugado, o frontend deve funcionar 100% com `src/lib/mockData.ts`, isolando a camada de acesso a dados para troca transparente por `@supabase/supabase-js`.
- **Nomenclatura:**
  - Arquivos/componentes React: `PascalCase.tsx`.
  - Hooks, utilitários e libs: `camelCase.ts`.
  - Tabelas e colunas SQL: `snake_case` em inglês (conforme `supabase/schema.sql`), rótulos da UI sempre em `pt-BR`.
- **Qualidade:** antes de finalizar qualquer fase, rodar `npm run build` (incluindo checagem `tsc`) e corrigir todos os erros de TypeScript ou lint.

## 6. Deploy no GitHub Pages

- Configurar `base` no `vite.config.ts` via variável de ambiente `VITE_BASE_PATH` (ou `/<nome-do-repo>/`), permitindo fallback `'/'` em desenvolvimento local.
- Workflow de CI/CD em `.github/workflows/deploy.yml` usando `actions/upload-pages-artifact` e `actions/deploy-pages`.
- Nunca usar rotas que dependam de rewrite server-side; preferir `HashRouter`.
