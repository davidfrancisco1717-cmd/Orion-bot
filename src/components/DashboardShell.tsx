import { LogOut, Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { BrandMark } from './BrandMark';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

interface DashboardShellProps {
  title: string;
  subtitle?: string;
  navItems: NavItem[];
  mobileQuickItems?: NavItem[];
  headerAction?: ReactNode;
  children: ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  navItems,
  mobileQuickItems,
  headerAction,
  children,
}: DashboardShellProps) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-white flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#101827]/90 border-r border-slate-400/15">
        <div className="h-16 px-5 flex items-center border-b border-slate-400/15">
          <Link to="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769FF] rounded">
            <BrandMark />
          </Link>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1769FF]/15 text-white border border-[#1769FF]/40'
                    : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
                }`
              }
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-400/15 space-y-3">
          {profile && (
            <div className="px-1">
              <p className="text-sm font-medium text-white truncate">{profile.fullName}</p>
              <p className="text-xs text-[#94A3B8] truncate">{profile.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[#94A3B8] hover:text-white hover:bg-white/5 border border-slate-400/15 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Terminar sessão</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header (compact <= 56px to respect 15% mobile sticky cap) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#070B14]/95 backdrop-blur border-b border-slate-400/15 flex items-center justify-between">
        <Link to="/" className="focus-visible:outline-none">
          <BrandMark />
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Abrir menu"
          className="w-11 h-11 flex items-center justify-center rounded-lg text-white hover:bg-white/5"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-[#070B14]/95 backdrop-blur-md flex flex-col p-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-400/15">
            <BrandMark />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Fechar menu"
              className="w-11 h-11 flex items-center justify-center rounded-lg text-white hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="flex-1 py-4 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium min-h-[44px] ${
                    isActive
                      ? 'bg-[#1769FF]/20 text-white border border-[#1769FF]/40'
                      : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium text-white bg-white/5 border border-slate-400/20 min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>Terminar sessão</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-16 lg:pb-0">
        <div className="hidden lg:flex h-16 px-8 items-center justify-between border-b border-slate-400/15 bg-[#070B14]/80 backdrop-blur sticky top-0 z-20">
          <div>
            <h1 className="text-lg font-semibold text-white">{title}</h1>
            {subtitle && <p className="text-xs text-[#94A3B8]">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-4">
            {profile?.role === 'ADMIN' && (
              <Link
                to={window.location.pathname.startsWith('/admin') ? '/dashboard' : '/admin'}
                className="text-xs font-medium text-[#00A8FF] hover:text-white transition-colors whitespace-nowrap"
              >
                {window.location.pathname.startsWith('/admin') ? 'Ver Painel Cliente' : 'Ir para Administração'}
              </Link>
            )}
            {headerAction}
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <div className="lg:hidden mb-5">
            <h1 className="text-xl font-semibold text-white">{title}</h1>
            {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>

      {/* Android / Mobile Compact Bottom Thumb Bar */}
      {mobileQuickItems && mobileQuickItems.length > 0 && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#101827]/95 backdrop-blur border-t border-slate-400/15 flex items-center justify-around px-1">
          {mobileQuickItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-w-[60px] text-[11px] font-medium ${
                  isActive ? 'text-[#00A8FF]' : 'text-[#94A3B8]'
                }`
              }
            >
              {item.icon}
              <span className="truncate max-w-[68px]">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
