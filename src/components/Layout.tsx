import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Repeat2,
  Sparkles,
} from 'lucide-react';
import type { UserProfile } from '../lib/types';

interface LayoutProps {
  profile: UserProfile;
  onLogout: () => void;
  onQuickSwitchRole: () => void;
  children: ReactNode;
}

export function BrandMark() {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M16 5v22M10 12h12"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="9" cy="23" r="2.2" fill="#78b8c6" />
        <circle cx="23" cy="23" r="2.2" fill="#78b8c6" />
      </svg>
    </div>
  );
}

export function Layout({
  profile,
  onLogout,
  onQuickSwitchRole,
  children,
}: LayoutProps) {
  const isAdmin = profile.role === 'admin';

  const navItems = isAdmin
    ? [
        { to: '/admin', label: 'Painel da Central', short: 'Painel', icon: LayoutDashboard },
        { to: '/report', label: 'Enviar Relatório', short: 'Relatório', icon: ClipboardList },
        { to: '/assistant', label: 'Assistente', short: 'Assistente', icon: Sparkles },
      ]
    : [
        { to: '/report', label: 'Meu Relatório', short: 'Relatório', icon: ClipboardList },
        { to: '/assistant', label: 'Assistente', short: 'Assistente', icon: Sparkles },
      ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                Rede de Igrejas
              </p>
              <p className="truncate text-xs text-slate-500">
                {profile.fullName}
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navegação principal">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onQuickSwitchRole}
              title={isAdmin ? 'Alternar para visão Pastor Local' : 'Alternar para visão Central'}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Repeat2 className="h-4 w-4 text-brand-700" />
              <span className="hidden sm:inline">
                {isAdmin ? 'Ver como Pastor' : 'Ver como Central'}
              </span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sair"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-10">
        {children}
      </main>

      <footer className="hidden border-t border-slate-200/70 bg-white py-4 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-xs text-slate-500">
          <span>Modo Demonstração — dados salvos localmente neste navegador</span>
          <span>Pronto para integração com Supabase</span>
        </div>
      </footer>

      {/* Navegação inferior fixa para celular */}
      <nav
        aria-label="Navegação inferior"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      >
        <div className={`mx-auto grid max-w-md ${navItems.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {navItems.map(({ to, short, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                  isActive ? 'text-brand-700' : 'text-slate-500'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{short}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
