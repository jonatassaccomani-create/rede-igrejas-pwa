import { useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  FolderOpen,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  addKnowledgeDoc,
  askLocalAssistant,
  ASSISTANT_CONTEXT_LABELS,
  DOCUMENT_CATEGORY_LABELS,
  getKnowledgeDocs,
  removeKnowledgeDoc,
  type AssistantContext,
  type AssistantMessage,
  type DocumentCategory,
  type KnowledgeDoc,
} from '../lib/assistantService';
import { AVAILABLE_PERIODS, DEFAULT_PERIOD } from '../lib/mockData';
import type { Church, ChurchReport, ReportPeriod, UserProfile } from '../lib/types';

interface AssistantPageProps {
  profile: UserProfile;
  churches: Church[];
  reports: ChurchReport[];
}

const CONTEXT_OPTIONS: AssistantContext[] = [
  'all',
  'reports',
  'biblia',
  'estudo',
  'musica',
  'ata',
];

const QUICK_PROMPTS = [
  'Quantas igrejas já enviaram?',
  'Quais igrejas estão pendentes?',
  'Qual o resumo de membros, FA’s e células?',
  'Quais igrejas precisam de atenção?',
];

export function AssistantPage({ profile, churches, reports }: AssistantPageProps) {
  const isAdmin = profile.role === 'admin';
  const [period, setPeriod] = useState<ReportPeriod>(DEFAULT_PERIOD);
  const [context, setContext] = useState<AssistantContext>('all');
  const [activeTab, setActiveTab] = useState<'chat' | 'library'>('chat');
  const [docs, setDocs] = useState<KnowledgeDoc[]>(() => getKnowledgeDocs());
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('estudo');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleChurches = isAdmin
    ? churches
    : churches.filter((c) => c.id === profile.churchId);
  const visibleReports = isAdmin
    ? reports
    : reports.filter((r) => r.churchId === profile.churchId);

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: isAdmin
        ? 'Olá! Sou o Assistente da Rede. Meus números vêm sempre de cálculos determinísticos (nunca invento somas) e cito as fontes usadas em cada resposta. O que você deseja consultar?'
        : 'Olá! Posso consultar os relatórios da sua congregação e os estudos/Bíblia/cifras compartilhados na biblioteca, sempre citando as fontes.',
      sources: [
        {
          type: 'report',
          title: 'Motor RAG Híbrido (Modo Demo)',
          reference: isAdmin ? 'Visão Central — todas as igrejas' : 'Isolado por church_id',
        },
      ],
      toolsUsed: [],
      createdAt: new Date().toISOString(),
    },
  ]);

  const sendQuestion = (rawText: string) => {
    const question = rawText.trim();
    if (!question) return;

    const userMsg: AssistantMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: 'user',
      text: question,
      sources: [],
      toolsUsed: [],
      createdAt: new Date().toISOString(),
    };

    const reply = askLocalAssistant({
      question,
      context,
      period,
      churches: visibleChurches,
      reports: visibleReports,
      docs,
    });

    const assistantMsg: AssistantMessage = {
      id: `a-${crypto.randomUUID()}`,
      role: 'assistant',
      ...reply,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isTextLike =
      file.name.toLowerCase().endsWith('.txt') ||
      file.name.toLowerCase().endsWith('.md');

    let content = '';
    if (isTextLike) {
      content = await file.text();
    } else {
      content = `Arquivo PDF anexado localmente (${file.name}). Em produção, execute scripts/ingest_docs.ts após extrair o texto para gerar embeddings no pgvector.`;
    }

    const title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    const next = addKnowledgeDoc({
      title,
      category: uploadCategory,
      fileName: file.name,
      content: content.slice(0, 12000),
      sizeBytes: file.size,
    });
    setDocs(next);
    setUploadNotice(`"${file.name}" adicionado em ${DOCUMENT_CATEGORY_LABELS[uploadCategory]}.`);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            Assistente RAG Híbrido
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Assistente da Igreja
          </h1>
          <p className="text-sm text-slate-500">
            Números via funções determinísticas + busca na biblioteca com fontes citadas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Período de consulta"
            value={period.referenceDate}
            onChange={(e) => {
              const found = AVAILABLE_PERIODS.find((p) => p.referenceDate === e.target.value);
              if (found) setPeriod(found);
            }}
            className="input-field min-h-10 w-auto py-2 text-sm font-medium"
          >
            {AVAILABLE_PERIODS.map((p) => (
              <option key={p.referenceDate} value={p.referenceDate}>
                {p.periodLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setActiveTab((t) => (t === 'chat' ? 'library' : 'chat'))}
            className="btn-secondary min-h-10 shrink-0 px-3 text-xs sm:text-sm"
          >
            {activeTab === 'chat' ? (
              <>
                <FolderOpen className="h-4 w-4 text-brand-700" />
                Biblioteca ({docs.length})
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-brand-700" />
                Voltar ao Chat
              </>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'chat' ? (
        <div className="space-y-4">
          {/* Filtro de contexto */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtro de contexto">
            {CONTEXT_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setContext(opt)}
                className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${
                  context === opt
                    ? 'bg-brand-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {ASSISTANT_CONTEXT_LABELS[opt]}
              </button>
            ))}
          </div>

          {/* Área de mensagens */}
          <section className="surface-card flex min-h-[420px] flex-col overflow-hidden">
            <div className="flex-1 space-y-4 p-4 sm:p-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${
                      msg.role === 'user'
                        ? 'bg-brand-700 text-white'
                        : 'border border-slate-200/80 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>

                    {msg.role === 'assistant' && msg.sources.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Fontes citadas
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, idx) => (
                            <span
                              key={`${src.title}-${idx}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                            >
                              <BookOpen className="h-3 w-3 text-brand-700" />
                              <strong className="font-semibold text-slate-800">
                                {src.title}
                              </strong>
                              <span>• {src.reference}</span>
                            </span>
                          ))}
                        </div>
                        {msg.toolsUsed.length > 0 && (
                          <p className="text-[10px] text-slate-400">
                            Ferramentas determinísticas: {msg.toolsUsed.join(', ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Sugestões rápidas */}
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendQuestion(p)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Campo de envio */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 sm:p-4"
            >
              <input
                type="text"
                placeholder="Pergunte sobre relatórios, Bíblia, estudos ou atas..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="input-field min-h-11 flex-1 text-sm"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Enviar pergunta"
                className="btn-primary h-11 shrink-0 px-4"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Perguntar</span>
              </button>
            </form>
          </section>
        </div>
      ) : (
        /* Biblioteca de Documentos e Upload */
        <section className="surface-card space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Biblioteca de Conhecimento (RAG)
            </h2>
            <p className="text-sm text-slate-500">
              Indexe estudos, Bíblia, músicas/cifras e atas (`.txt`, `.md`, `.pdf`).
            </p>
          </div>

          {isAdmin ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-brand-300 bg-brand-50/40 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label htmlFor="doc-category" className="mb-1 block text-xs font-medium text-slate-700">
                    Categoria do documento
                  </label>
                  <select
                    id="doc-category"
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
                    className="input-field bg-white text-sm font-medium"
                  >
                    {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {DOCUMENT_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="rag-file-upload"
                  />
                  <label
                    htmlFor="rag-file-upload"
                    className="btn-primary w-full cursor-pointer sm:w-auto"
                  >
                    <Upload className="h-4 w-4" />
                    Enviar arquivo (.pdf, .txt, .md)
                  </label>
                </div>
              </div>

              {uploadNotice && (
                <p className="text-xs font-medium text-emerald-700">{uploadNotice}</p>
              )}
              <p className="text-xs text-slate-500">
                No modo demo, arquivos <code>.txt</code> e <code>.md</code> ficam pesquisáveis neste navegador. Em produção, use o script <code>scripts/ingest_docs.ts</code> para gerar embeddings <code>vector(768)</code> no Supabase.
              </p>
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Apenas a liderança da Igreja Central (admin) pode adicionar ou remover arquivos da biblioteca.
            </p>
          )}

          {docs.length === 0 ? (
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-8 text-center text-sm text-slate-500">
              Nenhum documento indexado ainda. A biblioteca inicia limpa.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
              {docs.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {doc.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {DOCUMENT_CATEGORY_LABELS[doc.category]} • {doc.fileName} •{' '}
                        {(doc.sizeBytes / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setDocs(removeKnowledgeDoc(doc.id))}
                      aria-label={`Remover ${doc.title}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
