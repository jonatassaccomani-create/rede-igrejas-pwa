/**
 * Script de Ingestão RAG para public.knowledge_documents (Supabase + pgvector)
 *
 * Uso:
 *   GEMINI_API_KEY=... SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node --experimental-strip-types scripts/ingest_docs.ts --dir ./docs --category estudo
 *
 * Categorias válidas: 'biblia' | 'estudo' | 'musica' | 'ata'
 * Sem chaves de API, roda automaticamente em modo DRY-RUN gerando chunks para inspeção.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

type DocumentCategory = 'biblia' | 'estudo' | 'musica' | 'ata';

interface DocumentChunk {
  title: string;
  category: DocumentCategory;
  file_path: string;
  content_chunk: string;
  chunk_index: number;
  church_id: string | null;
  metadata: Record<string, unknown>;
}

const VALID_CATEGORIES = new Set<DocumentCategory>(['biblia', 'estudo', 'musica', 'ata']);
const CHUNK_SIZE = 900;
const CHUNK_OVERLAP = 150;

function parseArgs(): {
  dir: string;
  category: DocumentCategory;
  churchId: string | null;
} {
  const args = process.argv.slice(2);
  let dir = './docs';
  let category: DocumentCategory = 'estudo';
  let churchId: string | null = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dir' && args[i + 1]) dir = args[++i];
    else if (args[i] === '--category' && args[i + 1]) {
      const val = args[++i] as DocumentCategory;
      if (VALID_CATEGORIES.has(val)) category = val;
    } else if (args[i] === '--church-id' && args[i + 1]) {
      churchId = args[++i];
    }
  }

  return { dir, category, churchId };
}

function chunkText(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + CHUNK_SIZE, cleaned.length);
    if (end < cleaned.length) {
      const lastBreak = cleaned.lastIndexOf('\n', end);
      const lastPeriod = cleaned.lastIndexOf('. ', end);
      const cut = Math.max(lastBreak, lastPeriod);
      if (cut > start + CHUNK_SIZE * 0.5) {
        end = cut + 1;
      }
    }
    const piece = cleaned.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= cleaned.length) break;
    start = Math.max(0, end - CHUNK_OVERLAP);
  }

  return chunks;
}

function collectFiles(rootDir: string): string[] {
  const results: string[] = [];
  let entries: string[] = [];
  try {
    entries = readdirSync(rootDir);
  } catch {
    return [];
  }

  for (const entry of entries) {
    const full = join(rootDir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...collectFiles(full));
    } else {
      const ext = extname(entry).toLowerCase();
      if (ext === '.txt' || ext === '.md') {
        results.push(full);
      } else if (ext === '.pdf') {
        console.warn(
          `[ingest_docs] PDF detectado (${full}). Converta o texto antes (ex.: pdftotext) para melhor qualidade de chunks.`
        );
      }
    }
  }
  return results;
}

async function generateEmbedding(text: string, apiKey: string): Promise<number[]> {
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
  if (!res.ok) {
    throw new Error(`Falha ao gerar embedding: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { embedding?: { values?: number[] } };
  if (!data.embedding?.values) {
    throw new Error('Resposta de embedding inválida.');
  }
  return data.embedding.values;
}

async function main(): Promise<void> {
  const { dir, category, churchId } = parseArgs();
  const files = collectFiles(dir);

  if (files.length === 0) {
    console.log(
      `[ingest_docs] Nenhum arquivo .txt ou .md encontrado em "${dir}". Crie a pasta com seus estudos/bíblia/cifras/atas e rode novamente.`
    );
    return;
  }

  const chunks: DocumentChunk[] = [];
  for (const filePath of files) {
    const raw = readFileSync(filePath, 'utf-8');
    const title = basename(filePath, extname(filePath)).replace(/[-_]+/g, ' ');
    const pieces = chunkText(raw);
    pieces.forEach((content, idx) => {
      chunks.push({
        title,
        category,
        file_path: filePath,
        content_chunk: content,
        chunk_index: idx,
        church_id: churchId,
        metadata: {
          filename: basename(filePath),
          char_count: content.length,
          ingested_at: new Date().toISOString(),
        },
      });
    });
  }

  console.log(`[ingest_docs] ${files.length} arquivo(s) → ${chunks.length} chunk(s) (${category}).`);

  const geminiKey = process.env.GEMINI_API_KEY || '';
  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!geminiKey || !supabaseUrl || !serviceKey) {
    console.log('[ingest_docs] DRY-RUN: defina GEMINI_API_KEY, SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY para gravar no Supabase.');
    console.log('[ingest_docs] Exemplo do 1º chunk:', chunks[0]);
    return;
  }

  for (const chunk of chunks) {
    const embedding = await generateEmbedding(chunk.content_chunk, geminiKey);
    const res = await fetch(`${supabaseUrl}/rest/v1/knowledge_documents`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        ...chunk,
        embedding,
      }),
    });
    if (!res.ok) {
      throw new Error(`Erro ao inserir chunk ${chunk.chunk_index} de ${chunk.title}: HTTP ${res.status}`);
    }
  }

  console.log(`[ingest_docs] ${chunks.length} chunk(s) inseridos com sucesso em public.knowledge_documents.`);
}

main().catch((err) => {
  console.error('[ingest_docs] Erro fatal:', err);
  process.exit(1);
});
