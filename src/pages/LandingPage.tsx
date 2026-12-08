import {
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark, formatMoney } from '../components/BrandMark';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/apiClient';
import type { Plan, PlatformSettings } from '../types/domain';

const HERO_IMAGE = '/src/assets/images/hero_orion_desk_1796738691912.jpg';
const VAULT_IMAGE = '/src/assets/images/orion_access_vault_1796738692727.jpg';

const FAQ_ITEMS = [
  {
    q: 'A ORION ACCESS recolhe ou guarda a palavra-passe da Broker QX?',
    a: 'Não. A plataforma gere exclusivamente a sua conta ORION ACCESS, assinatura e pagamentos. Quando a assinatura está ativa, disponibilizamos a ligação segura para o site oficial do Orion Trader Bot, onde inicia sessão diretamente.',
  },
  {
    q: 'Como funciona a ativação após o pagamento?',
    a: 'Ao escolher um plano no painel, é gerado um pedido pendente com as instruções de pagamento. Após submeter a referência ou o comprovativo, a administração valida o pagamento e o servidor ativa imediatamente a sua assinatura.',
  },
  {
    q: 'O que acontece quando a minha assinatura expira?',
    a: 'Na data de expiração calculada pelo servidor, o estado passa automaticamente a expirado e o acesso ao botão do Orion Trader Bot no painel é suspenso até que realize uma renovação.',
  },
  {
    q: 'A plataforma garante resultados ou lucros operacionais?',
    a: 'Não. A ORION ACCESS é uma plataforma de gestão de assinaturas e acesso tecnológico. Operações financeiras envolvem risco e não garantimos rentabilidade ou taxas de acerto.',
  },
];

export function LandingPage() {
  const { firebaseUser, profile } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [vaultImgFailed, setVaultImgFailed] = useState(false);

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
      } catch {
        // Keep graceful fallback
      } finally {
        if (active) setLoadingPlans(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div id="inicio" className="min-h-screen bg-[#070B14] text-white flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="h-16 px-4 sm:px-6 lg:px-12 border-b border-slate-400/15 bg-[#070B14]/90 backdrop-blur sticky top-0 z-30 flex items-center justify-between gap-8">
        <Link to="/" className="focus-visible:outline-none">
          <BrandMark />
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
          <a href="#inicio" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Início
          </a>
          <a href="#funcionalidades" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Funcionalidades
          </a>
          <a href="#planos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Planos
          </a>
          {!firebaseUser && (
            <Link to="/login" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Entrar
            </Link>
          )}
        </nav>

        <div className="shrink-0">
          {firebaseUser ? (
            <Link
              to={profile?.role === 'ADMIN' ? '/admin' : '/dashboard'}
              className="px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Abrir Painel
            </Link>
          ) : (
            <Link
              to="/register"
              className="px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Criar conta
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="orion-ambient-glow border-b border-slate-400/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#00A8FF]">
                  Plataforma Independente de Gestão de Assinaturas
                </p>
                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1] text-balance max-w-xl">
                  O seu acesso ao trading começa aqui.
                </h1>
                <p className="text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-xl">
                  Tenha acesso ao ambiente Orion Trader Bot através de uma assinatura simples, com gestão centralizada e acompanhamento da sua conta.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={firebaseUser ? '/dashboard' : '/register'}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>Começar agora</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
                <a
                  href="#planos"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-lg bg-white/5 hover:bg-white/10 border border-slate-400/20 text-white text-sm font-medium transition-colors whitespace-nowrap"
                >
                  Ver planos
                </a>
              </div>

              <div className="pt-4 border-t border-slate-400/15 grid grid-cols-3 gap-4 text-xs text-[#94A3B8]">
                <div>
                  <p className="font-semibold text-white">Controlo Central</p>
                  <p className="mt-0.5">Validação no servidor</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Ligação Direta</p>
                  <p className="mt-0.5">Acesso ao site oficial</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Zero Credenciais QX</p>
                  <p className="mt-0.5">Privacidade preservada</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-400/20 bg-[#101827] relative">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Estação de trabalho financeira ORION ACCESS"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-[#101827] to-[#070B14]">
                    <div className="text-center space-y-2">
                      <ShieldCheck className="w-10 h-10 text-[#00A8FF] mx-auto" />
                      <p className="text-sm font-semibold text-white">ORION ACCESS</p>
                      <p className="text-xs text-[#94A3B8]">Gestão centralizada de assinaturas</p>
                    </div>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/70 via-transparent to-transparent pointer-events-none" />
              </div>
            </div>
          </div>
        </section>

        {/* Service Presentation + How It Works */}
        <section id="funcionalidades" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 lg:py-20 space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-400/15 bg-[#101827]">
                {!vaultImgFailed ? (
                  <img
                    src={VAULT_IMAGE}
                    alt="Módulo de controlo de acesso seguro ORION ACCESS"
                    referrerPolicy="no-referrer"
                    onError={() => setVaultImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8">
                    <Lock className="w-10 h-10 text-[#1769FF]" />
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#00A8FF]">Como funciona</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white text-balance">
                  Gestão transparente da subscrição ao acesso
                </h2>
                <p className="text-sm text-[#94A3B8] max-w-2xl">
                  Centralizamos o processo de contratação, envio de comprovativos, validação administrativa e controlo de validade em um único painel.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="orion-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-white">01. Criação de conta</h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Registe-se com o seu email ou conta Google para aceder ao painel pessoal.
                  </p>
                </div>
                <div className="orion-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-white">02. Escolha do plano</h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Selecione a duração pretendida e receba as instruções de pagamento.
                  </p>
                </div>
                <div className="orion-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-white">03. Confirmação segura</h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Submeta a referência ou comprovativo; a ativação ocorre no servidor após aprovação.
                  </p>
                </div>
                <div className="orion-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-white">04. Acesso ao robô</h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Com a assinatura ativa, o botão para o Orion Trader Bot é desbloqueado no seu painel.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Core Benefits */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-400/15">
            <div className="space-y-2 pt-2">
              <UserCheck className="w-5 h-5 text-[#00A8FF]" />
              <h3 className="text-base font-semibold text-white">Acompanhamento em tempo real</h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Consulte estado da assinatura, datas de início e expiração, dias restantes e histórico completo de pagamentos.
              </p>
            </div>
            <div className="space-y-2 pt-2">
              <SlidersHorizontal className="w-5 h-5 text-[#00A8FF]" />
              <h3 className="text-base font-semibold text-white">Renovações sem interrupção</h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Renove antes da expiração para acumular os novos dias de validade calculados diretamente pelo servidor.
              </p>
            </div>
            <div className="space-y-2 pt-2">
              <ShieldCheck className="w-5 h-5 text-[#00A8FF]" />
              <h3 className="text-base font-semibold text-white">Separação de credenciais</h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Nunca pedimos nem armazenamos a sua palavra-passe da Broker QX. O acesso externo abre diretamente no site oficial.
              </p>
            </div>
          </div>
        </section>

        {/* Plans Section */}
        <section id="planos" className="border-t border-slate-400/15 bg-[#101827]/35">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 lg:py-20 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs font-medium text-[#00A8FF]">Planos Disponíveis</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  Assinaturas configuráveis e transparentes
                </h2>
              </div>
              <Link to="/plans" className="text-sm font-medium text-[#00A8FF] hover:underline whitespace-nowrap">
                Ver página de planos
              </Link>
            </div>

            {loadingPlans ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="orion-card rounded-2xl p-6 h-72 animate-pulse" />
                ))}
              </div>
            ) : plans.length === 0 ? (
              <div className="orion-card rounded-2xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-white">Planos a ser publicados pela administração</h3>
                  <p className="text-sm text-[#94A3B8]">
                    Crie a sua conta para receber acesso assim que os pacotes comerciais estiverem publicados.
                  </p>
                </div>
                <Link
                  to="/register"
                  className="px-5 py-2.5 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold whitespace-nowrap text-center"
                >
                  Criar conta
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="orion-card orion-card-hover rounded-2xl p-6 flex flex-col justify-between space-y-6"
                  >
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                        <p className="text-xs text-[#94A3B8] tabular-nums mt-0.5">
                          {plan.durationDays} dias de acesso
                        </p>
                      </div>
                      <div className="pb-4 border-b border-slate-400/15">
                        <span className="text-3xl font-bold font-mono tabular-nums text-white">
                          {formatMoney(plan.price, plan.currency)}
                        </span>
                      </div>
                      <p className="text-sm text-[#94A3B8]">{plan.description}</p>
                      <ul className="space-y-2">
                        {plan.benefits.map((b, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-sm text-white/90">
                            <Check className="w-4 h-4 text-[#16C784] shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      to={firebaseUser ? `/dashboard/subscription?select=${encodeURIComponent(plan.id)}` : '/register'}
                      className="w-full h-11 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                    >
                      <span>{firebaseUser ? 'Selecionar plano' : 'Começar agora'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FAQ Section */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-12 py-16 lg:py-20 space-y-8">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#00A8FF]">Perguntas Frequentes</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Esclarecimentos essenciais</h2>
          </div>

          <div className="divide-y divide-slate-400/15 border-y border-slate-400/15">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left py-1 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-medium text-white">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#94A3B8] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#00A8FF]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pt-2.5 text-sm text-[#94A3B8] leading-relaxed">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-400/15 bg-[#070B14] py-10 px-4 sm:px-6 lg:px-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between gap-8 text-xs text-[#94A3B8]">
          <div className="space-y-2 max-w-md">
            <BrandMark />
            <p className="leading-relaxed">
              Plataforma independente de gestão de assinaturas para acesso ao ambiente Orion Trader Bot. A ORION ACCESS não promete lucros, rentabilidade ou taxas de acerto e não recolhe credenciais da Broker QX.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-white">Navegação</p>
            <div className="flex flex-wrap gap-4">
              <Link to="/plans" className="hover:text-white">Planos</Link>
              <Link to="/login" className="hover:text-white">Entrar</Link>
              <Link to="/register" className="hover:text-white">Criar conta</Link>
              <Link to="/forgot-password" className="hover:text-white">Recuperar acesso</Link>
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-white">Contacto e Suporte</p>
            <p>{settings?.supportEmail || 'suporte@orionaccess.app'}</p>
            <p>© {new Date().getFullYear()} {settings?.platformName || 'ORION ACCESS'}. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
