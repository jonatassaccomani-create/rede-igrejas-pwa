import { useState } from 'react';
import { ArrowRight, Building2, Church as ChurchIcon, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../components/Layout';
import { buildDemoPastorProfile, DEMO_ADMIN_PROFILE } from '../lib/mockData';
import type { Church, UserProfile } from '../lib/types';

interface LoginPageProps {
  churches: Church[];
  onLogin: (profile: UserProfile) => void;
}

export function LoginPage({ churches, onLogin }: LoginPageProps) {
  const [selectedChurchId, setSelectedChurchId] = useState(
    churches.find((c) => !c.isCentral)?.id ?? churches[0]?.id ?? ''
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const handlePastorDemo = () => {
    const church = churches.find((c) => c.id === selectedChurchId) ?? churches[0];
    if (!church) return;
    onLogin(buildDemoPastorProfile(church.id, church.name));
  };

  const handleAdminDemo = () => {
    onLogin(DEMO_ADMIN_PROFILE);
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setFormNotice('Informe seu e-mail ou use os acessos rápidos abaixo.');
      return;
    }
    if (email.toLowerCase().includes('central') || email.toLowerCase().includes('admin')) {
      handleAdminDemo();
      return;
    }
    handlePastorDemo();
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col items-center text-center">
          <BrandMark />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Rede de Igrejas
          </h1>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-600">
            Portal de relatórios semestrais e mensais. Preencha pelo celular em menos de 2 minutos.
          </p>
        </div>

        {/* Acesso rápido para validação (modo demo) */}
        <section className="surface-card space-y-4 p-5 sm:p-6" aria-label="Acesso rápido de demonstração">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Acesso rápido (Modo Demo)
            </h2>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
              Sem senha
            </span>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700 shadow-sm">
                <ChurchIcon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">
                  Pastor Local (Filial)
                </p>
                <p className="text-xs text-slate-500">
                  Preenche e acompanha apenas a própria igreja.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="demo-church" className="mb-1 block text-xs font-medium text-slate-600">
                Selecione sua congregação
              </label>
              <select
                id="demo-church"
                value={selectedChurchId}
                onChange={(e) => setSelectedChurchId(e.target.value)}
                className="input-field bg-white text-sm font-medium"
              >
                {churches.map((church) => (
                  <option key={church.id} value={church.id}>
                    {church.name}
                    {church.isCentral ? ' (Central)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handlePastorDemo}
              className="btn-primary w-full"
            >
              Entrar como Pastor Local
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700 shadow-sm">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">
                  Pastor Principal (Central)
                </p>
                <p className="text-xs text-slate-500">
                  Painel consolidado, semáforo de saúde e exportação CSV/XLSX.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAdminDemo}
              className="btn-secondary w-full border-brand-200 text-brand-800 hover:bg-brand-50"
            >
              Entrar como Igreja Central
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Formulário de login tradicional (pronto para Supabase Auth) */}
        <section className="surface-card p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-slate-900">Entrar com conta</h2>
          <p className="mt-1 text-xs text-slate-500">
            No ambiente em produção, a autenticação será feita via Supabase Auth.
          </p>

          <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="login-email" className="mb-1 block text-xs font-medium text-slate-700">
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="pastor@suaigreja.org.br"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFormNotice(null);
                }}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1 block text-xs font-medium text-slate-700">
                Senha
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
              />
            </div>

            {formNotice && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                {formNotice}
              </p>
            )}

            <button type="submit" className="btn-secondary w-full">
              Acessar
            </button>
          </form>
        </section>

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-700" />
          Isolamento estrito por igreja — dados zerados para nova coleta
        </p>
      </div>
    </div>
  );
}
