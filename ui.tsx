import { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Moon, Sun, LogOut, Bell } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/useTheme';
import type { Notification } from '@/lib/types';

const LOGO_SRC = '/Screenshot_2026-12-15-00-19-06-39_7352322957d4404136654ef4adb64504.jpg';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  return (
    <span className={`${s} flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-slate-200 dark:ring-slate-700`}>
      <img src={LOGO_SRC} alt="Logo APRTPCoB" className="h-full w-full object-contain" />
    </span>
  );
}

export function ThemeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <button onClick={toggle} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800" aria-label="Basculer le thème">
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
    </div>
  );
}

export function EmptyState({ icon, titre, texte }: { icon: ReactNode; titre: string; texte?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-700">
      <div className="mb-3 text-slate-300 dark:text-slate-600">{icon}</div>
      <p className="font-medium text-slate-600 dark:text-slate-300">{titre}</p>
      {texte && <p className="mt-1 max-w-sm text-sm text-slate-400">{texte}</p>}
    </div>
  );
}

export function StatusBadge({ label, className }: { label: string; className: string }) {
  return <span className={`badge ${className}`}>{label}</span>;
}

interface DashLayoutProps {
  title: string;
  subtitle?: string;
  nav: Array<{ to: string; label: string; icon: ReactNode; end?: boolean }>;
  notifications?: Notification[];
  onMarkAllRead?: () => void;
  children: ReactNode;
}

export function DashLayout({ title, subtitle, nav, notifications, onMarkAllRead, children }: DashLayoutProps) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const unread = notifications?.filter((n) => !n.lu).length ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <button className="flex items-center gap-2.5 text-left" onClick={() => navigate('/')}>
            <Logo size="sm" />
            <div className="hidden sm:block">
              <p className="text-sm font-bold leading-tight text-slate-800 dark:text-slate-100">APRTPCoB BASSILA</p>
              <p className="text-xs leading-tight text-emerald-600 dark:text-emerald-400">Tech Services</p>
            </div>
          </button>
          <div className="flex items-center gap-1">
            <div className="relative">
              <button
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                onClick={() => onMarkAllRead?.()}
                title={unread ? `${unread} notification(s) non lue(s) - cliquer pour tout marquer lu` : 'Aucune notification non lue'}
              >
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
            </div>
            <ThemeToggle />
            <button
              onClick={async () => { await signOut(); navigate('/'); }}
              className="btn-secondary px-3 py-1.5"
              title="Se déconnecter"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Quitter</span>
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 pb-2 sm:px-4">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 animate-fade-in">
          <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100 sm:text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        <div className="animate-fade-in">{children}</div>
      </main>
    </div>
  );
}

export function DashboardTiles({ title, items }: { title: string; items: Array<{ to: string; label: string; icon: ReactNode }> }) {
  return (
    <section className="overflow-hidden rounded-3xl bg-[#29272f] p-4 shadow-xl sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Logo size="sm" /><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">APRTPCoB</p><h2 className="text-lg font-bold uppercase text-white sm:text-xl">{title}</h2></div></div>
        <span className="rounded-full border border-white/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">Accès rapide</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <Link key={item.to} to={item.to} className="group flex min-h-32 flex-col justify-between bg-emerald-500 p-4 text-white transition duration-200 hover:-translate-y-1 hover:bg-emerald-400 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-white sm:min-h-36 sm:p-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-black/10 transition-transform group-hover:scale-110">{item.icon}</span>
            <span className="mt-5 text-sm font-bold uppercase leading-tight sm:text-base">{item.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function StatCard({ icon, label, value, tone = 'emerald' }: { icon: ReactNode; label: string; value: string | number; tone?: string }) {
  const tones: Record<string, string> = {
    emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    blue: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    red: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${tones[tone] ?? tones.emerald}`}>{icon}</div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{value}</p>
      </div>
    </div>
  );
}
