import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark, formatMoney } from '../components/BrandMark';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/apiClient';
import type { Plan, PlatformSettings } from '../types/domain';

export function PlansPage() {
  const { firebaseUser, profile } = useAuth();
  const navigate = useNavigate();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ plans: Plan[]; settings: PlatformSettings }>(
          '/api/public/bootstrap',
          { requireAuth: false }
        );
        if (!active) return;
        setPlans(res.plans);
        setSettings(res.settings);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar planos.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectPlan = (planId: string) => {
    if (!firebaseUser) {
      navigate('/register');
      return;
    }
    navigate(`/dashboard/subscription?select=${encodeURIComponent(planId)}`);
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-white flex flex-col">
      <header className="h-16 px-6 lg:px-12 border-b border-slate-400/15 flex items-center justify-between gap-8 bg-[#070B14]/90 backdrop-blur sticky top-0 z-30">
        <Link to="/" className="focus-visible:outline-none">
          <BrandMark />
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#94A3B8]">
          <Link to="/" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Início
          </Link>
          <Link to="/plans" className="text-white whitespace-nowrap shrink-0">
            Planos
          </Link>
          {firebaseUser ? (
            <Link
              to={profile?.role === 'ADMIN' ? '/admin' : '/dashboard'}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Painel
            </Link>
          ) : (
            <Link to="/login" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Entrar
            </Link>
          )}
        </nav>
        <div className="shrink-0">
          {firebaseUser ? (
            <Link
              to={profile?.role === 'ADMIN' ? '/admin' : '/dashboard'}
              className="px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              Abrir Painel
            </Link>
          ) : (
            <Link
              to="/register"
              className="px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              Criar conta
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 lg:px-12 py-14 max-w-6xl w-full mx-auto space-y-10 orion-ambient-glow">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium text-[#00A8FF]">Planos de Assinatura</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Escolha a duração ideal para o seu acesso
          </h1>
          <p className="text-base text-[#94A3B8]">
            Todos os planos garantem acesso centralizado através do painel ORION ACCESS e ativação imediata após confirmação do pagamento.
          </p>
        </div>

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="orion-card rounded-2xl p-6 h-80 animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
            {error}
          </div>
        )}

        {!loading && !error && plans.length === 0 && (
          <div className="orion-card rounded-2xl p-8 space-y-4">
            <h2 className="text-lg font-semibold text-white">Planos em configuração</h2>
            <p className="text-sm text-[#94A3B8] max-w-xl">
              Os planos comerciais são configurados dinamicamente pela administração na consola de gestão. Volte em breve ou contacte{' '}
              <span className="text-white">{settings?.supportEmail || 'o suporte'}</span>.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/register"
                className="px-4 py-2.5 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-medium transition-colors"
              >
                Criar conta gratuita
              </Link>
            </div>
          </div>
        )}

        {!loading && plans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="orion-card orion-card-hover rounded-2xl p-6 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-white">{plan.name}</h2>
                    <p className="text-xs text-[#94A3B8] tabular-nums">
                      Duração: {plan.durationDays} {plan.durationDays === 1 ? 'dia' : 'dias'}
                    </p>
                  </div>

                  <div className="pt-2 pb-4 border-b border-slate-400/15">
                    <span className="text-3xl font-bold text-white font-mono tabular-nums">
                      {formatMoney(plan.price, plan.currency)}
                    </span>
                  </div>

                  <p className="text-sm text-[#94A3B8] leading-relaxed">{plan.description}</p>

                  <ul className="space-y-2.5 pt-1">
                    {plan.benefits.map((benefit, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-white/90">
                        <Check className="w-4 h-4 text-[#16C784] shrink-0 mt-0.5" />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan.id)}
                  className="w-full h-11 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{firebaseUser ? 'Contratar plano' : 'Começar com este plano'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
