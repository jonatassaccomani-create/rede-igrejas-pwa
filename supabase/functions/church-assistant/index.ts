// Supabase Edge Function (Deno): Assistente Agêntico / RAG Híbrido
// Separa explicitamente:
//   (a) Tool Calling determinístico (SQL RPCs: get_period_summary, list_missing_reports, compare_church_health)
//   (b) Busca vetorial pgvector (match_knowledge_documents)
//
// Variáveis de ambiente necessárias (Supabase Secrets):
//   SUPABASE_URL
//   SUPABASE_ANON_KEY
//   GEMINI_API_KEY (opcional — se ausente, responde de forma determinística citando as fontes)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type ContextFilter = 'all' | 'reports' | 'biblia' | 'estudo' | 'musica' | 'ata';

interface SourceCitation {
  type: 'report' | 'biblia' | 'estudo' | 'musica' | 'ata';
  title: string;
  reference: string;
  excerpt?: string;
}

interface AssistantRequest {
  question: string;
  context?: ContextFilter;
  periodType?: 'semestral' | 'mensal';
  referenceDate?: string;
  previousReferenceDate?: string;
}

async function generateQueryEmbedding(text: string, apiKey: string): Promise<number[] | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'models/text-embedding-004',
        content: { parts: [{ text }] },
      }),
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return Array.isArray(data?.embedding?.values) ? data.embedding.values : null;
}

async function synthesizeWithGemini(
  question: string,
  deterministicData: Record<string, unknown> | null,
  ragChunks: Array<{ title: string; category: string; content_chunk: string }>,
  apiKey: string
): Promise<string | null> {
  const systemInstruction = [
    'Você é o Assistente Pastoral da Rede de Igrejas (pt-BR).',
    'REGRAS ESTRITAS:',
    '1. NUNCA invente ou some números de cabeça. Use APENAS os valores exatos do bloco DADOS_DETERMINISTICOS.',
    '2. Ao citar estudos, Bíblia, músicas/cifras ou atas, baseie-se APENAS em TRECHOS_RECUPERADOS.',
    '3. Cite explicitamente as fontes no texto.',
    '4. Se não houver dados suficientes, diga claramente.',
  ].join('\n');

  const prompt = [
    `PERGUNTA: ${question}`,
    '',
    `DADOS_DETERMINISTICOS:\n${JSON.stringify(deterministicData ?? {}, null, 2)}`,
    '',
    `TRECHOS_RECUPERADOS:\n${ragChunks
      .map((c, i) => `[Fonte ${i + 1}: ${c.title} (${c.category})]\n${c.content_chunk}`)
      .join('\n\n')}`,
  ].join('\n');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.15, maxOutputTokens: 700 },
      }),
    }
  );

  if (!res.ok) return null;
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Token de autenticação obrigatório.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') ?? '';

    // Usa o JWT do usuário para que TODAS as RPCs respeitem o RLS por church_id!
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const body = (await req.json()) as AssistantRequest;
    const question = (body.question || '').trim();
    const context: ContextFilter = body.context || 'all';
    const periodType = body.periodType || 'semestral';
    const referenceDate = body.referenceDate || '2026-07-01';
    const previousReferenceDate = body.previousReferenceDate || '2026-01-01';

    if (!question) {
      return new Response(JSON.stringify({ error: 'Pergunta vazia.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const sources: SourceCitation[] = [];
    const shouldQueryReports = context === 'all' || context === 'reports';
    const shouldQueryDocs = context !== 'reports';

    // (a) Tool Calling Determinístico (SQL)
    let deterministicData: Record<string, unknown> | null = null;
    if (shouldQueryReports) {
      const [summaryRes, missingRes, healthRes] = await Promise.all([
        supabase.rpc('get_period_summary', {
          p_period_type: periodType,
          p_reference_date: referenceDate,
        }),
        supabase.rpc('list_missing_reports', {
          p_period_type: periodType,
          p_reference_date: referenceDate,
        }),
        supabase.rpc('compare_church_health', {
          p_period_type: periodType,
          p_reference_date: referenceDate,
          p_previous_date: previousReferenceDate,
        }),
      ]);

      deterministicData = {
        get_period_summary: summaryRes.data ?? null,
        list_missing_reports: missingRes.data ?? [],
        compare_church_health: healthRes.data ?? [],
      };

      sources.push({
        type: 'report',
        title: `Relatórios consolidados (${periodType})`,
        reference: `Período ${referenceDate} via RPCs SQL determinísticas`,
      });
    }

    // (b) Busca vetorial pgvector
    let ragChunks: Array<{
      title: string;
      category: 'biblia' | 'estudo' | 'musica' | 'ata';
      content_chunk: string;
      similarity: number;
    }> = [];

    if (shouldQueryDocs && geminiApiKey) {
      const queryEmbedding = await generateQueryEmbedding(question, geminiApiKey);
      if (queryEmbedding) {
        const filterCategory = context === 'all' ? null : context;
        const { data: docs } = await supabase.rpc('match_knowledge_documents', {
          query_embedding: queryEmbedding,
          match_count: 6,
          filter_category: filterCategory,
          similarity_threshold: 0.4,
        });
        ragChunks = (docs ?? []) as typeof ragChunks;
        for (const doc of ragChunks) {
          sources.push({
            type: doc.category,
            title: doc.title,
            reference: `Similaridade ${(doc.similarity * 100).toFixed(0)}%`,
            excerpt: doc.content_chunk.slice(0, 180),
          });
        }
      }
    }

    let answer: string | null = null;
    if (geminiApiKey) {
      answer = await synthesizeWithGemini(question, deterministicData, ragChunks, geminiApiKey);
    }

    if (!answer) {
      const summary = deterministicData?.get_period_summary as Record<string, number> | null;
      const missing = (deterministicData?.list_missing_reports as Array<{ church_name: string }>) ?? [];
      answer = summary
        ? [
            `Resumo determinístico (${referenceDate}):`,
            `• Relatórios enviados: ${summary.submitted_count}/${summary.total_churches} (${summary.pending_count} pendente(s))`,
            `• Membros: ${summary.members_total} | FA's: ${summary.regular_attendees_total} | Células: ${summary.total_cells}`,
            `• Batizandos: ${summary.baptisms_total} | Encontristas: ${summary.encounter_participants_total}`,
            missing.length > 0
              ? `• Pendentes: ${missing.map((m) => m.church_name).join(', ')}`
              : '• Nenhuma igreja pendente.',
          ].join('\n')
        : 'Configure GEMINI_API_KEY nos Secrets da Edge Function para respostas semânticas sobre a biblioteca.';
    }

    return new Response(
      JSON.stringify({
        answer,
        sources,
        toolsUsed: shouldQueryReports
          ? ['get_period_summary', 'list_missing_reports', 'compare_church_health']
          : [],
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Erro interno no assistente.',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
