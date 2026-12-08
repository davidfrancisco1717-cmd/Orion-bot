import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileCheck,
  HelpCircle,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  StatusIndicator,
  formatDatePt,
  formatDateTimePt,
  formatMoney,
} from '../components/BrandMark';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest, fetchProtectedProofBlobUrl } from '../lib/apiClient';
import type { ClientDashboardPayload, Payment, Plan } from '../types/domain';

const CLIENT_NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Painel', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/dashboard/robot', label: 'Orion Trader Bot', icon: <Bot className="w-4 h-4" /> },
  { to: '/dashboard/subscription', label: 'Minha assinatura', icon: <Calendar className="w-4 h-4" /> },
  { to: '/dashboard/payments', label: 'Pagamentos', icon: <CreditCard className="w-4 h-4" /> },
  { to: '/dashboard/profile', label: 'Meu perfil e Suporte', icon: <UserIcon className="w-4 h-4" /> },
];

const CLIENT_MOBILE_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Painel', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/dashboard/robot', label: 'Robô', icon: <Bot className="w-4 h-4" /> },
  { to: '/dashboard/subscription', label: 'Assinatura', icon: <Calendar className="w-4 h-4" /> },
  { to: '/dashboard/payments', label: 'Pagamentos', icon: <CreditCard className="w-4 h-4" /> },
  { to: '/dashboard/profile', label: 'Perfil', icon: <UserIcon className="w-4 h-4" /> },
];

function useClientDashboard() {
  const [data, setData] = useState<ClientDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const payload = await apiRequest<ClientDashboardPayload>('/api/client/dashboard');
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados do painel.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}

function EmailVerificationNotice() {
  const { firebaseUser, resendVerificationEmail, refreshProfile } = useAuth();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!firebaseUser || firebaseUser.emailVerified) return null;

  const handleResend = async () => {
    setBusy(true);
    try {
      await resendVerificationEmail();
      setSent(true);
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    try {
      await refreshProfile();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-6 p-4 rounded-xl bg-[#00A8FF]/10 border border-[#00A8FF]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="text-sm space-y-0.5">
        <p className="font-medium text-white">Confirme o seu endereço de email</p>
        <p className="text-xs text-[#94A3B8]">
          {sent
            ? 'Email de verificação reenviado. Verifique a sua caixa de entrada.'
            : 'Enviámos uma ligação de verificação para o seu email para reforçar a segurança da conta.'}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={busy}
          onClick={handleResend}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
        >
          Reenviar email
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleRefresh}
          className="px-3 py-1.5 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-xs font-medium text-white cursor-pointer"
        >
          Já verifiquei
        </button>
      </div>
    </div>
  );
}

// ─── 1. /dashboard Overview ──────────────────────────────────────────────────
export function ClientOverviewPage() {
  const { data, loading, error, reload } = useClientDashboard();

  const handleRobotLaunchClick = () => {
    void apiRequest('/api/client/robot-access', { method: 'POST' }).catch(() => undefined);
  };

  return (
    <DashboardShell
      title="Painel do Cliente"
      subtitle="Bem-vindo ao Orion Access."
      navItems={CLIENT_NAV_ITEMS}
      mobileQuickItems={CLIENT_MOBILE_ITEMS}
      headerAction={
        <button
          type="button"
          onClick={() => void reload()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-slate-400/15 text-xs font-medium text-white cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Atualizar</span>
        </button>
      }
    >
      <EmailVerificationNotice />

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="orion-card rounded-xl p-5 h-28 animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          {/* 5 Mandatory Informative Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="orion-card rounded-xl p-5 space-y-2">
              <p className="text-xs text-[#94A3B8]">Estado da assinatura</p>
              <div className="pt-1">
                <StatusIndicator status={data.verification.effectiveStatus} />
              </div>
            </div>

            <div className="orion-card rounded-xl p-5 space-y-2">
              <p className="text-xs text-[#94A3B8]">Plano atual</p>
              <p className="text-base font-semibold text-white truncate">
                {data.verification.plan?.name || 'Nenhum plano ativo'}
              </p>
            </div>

            <div className="orion-card rounded-xl p-5 space-y-2">
              <p className="text-xs text-[#94A3B8]">Data de início</p>
              <p className="text-base font-semibold font-mono tabular-nums text-white">
                {formatDatePt(data.verification.subscription?.startDate)}
              </p>
            </div>

            <div className="orion-card rounded-xl p-5 space-y-2">
              <p className="text-xs text-[#94A3B8]">Data de expiração</p>
              <p className="text-base font-semibold font-mono tabular-nums text-white">
                {formatDatePt(data.verification.subscription?.expirationDate)}
              </p>
            </div>

            <div className="orion-card rounded-xl p-5 space-y-2">
              <p className="text-xs text-[#94A3B8]">Dias restantes</p>
              <p className="text-base font-semibold font-mono tabular-nums text-white">
                {data.verification.accessGranted ? `${data.verification.remainingDays} dias` : '0 dias'}
              </p>
            </div>
          </div>

          {/* Primary Orion Trader Bot Access Section */}
          <section className="orion-card rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl font-bold text-white">Bem-vindo ao Orion Access.</h2>
              {data.verification.accessGranted && data.verification.botUrl ? (
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  A sua assinatura encontra-se ativa e validada pelo servidor. Utilize o botão abaixo para abrir o ambiente externo do Orion Trader Bot numa nova janela. As suas credenciais da Broker QX devem ser introduzidas diretamente no site oficial do robô.
                </p>
              ) : (
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  {data.verification.reason === 'EXPIRED'
                    ? 'A sua assinatura expirou e a ligação de acesso ao Orion Trader Bot foi desativada. Renove o seu plano para restabelecer o acesso.'
                    : data.verification.reason === 'SUSPENDED_USER' ||
                      data.verification.reason === 'SUSPENDED_SUBSCRIPTION'
                    ? 'O acesso da sua conta na plataforma ORION ACCESS encontra-se suspenso pela administração.'
                    : data.verification.reason === 'MAINTENANCE'
                    ? 'A plataforma está temporariamente em manutenção. Tente novamente em breve.'
                    : 'Não possui uma assinatura ativa neste momento. Escolha um plano e conclua o pagamento para desbloquear o acesso ao Orion Trader Bot.'}
                </p>
              )}
            </div>

            <div className="shrink-0 flex flex-col sm:flex-row gap-3">
              {data.verification.accessGranted && data.verification.botUrl ? (
                <a
                  href={data.verification.botUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleRobotLaunchClick}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-bold tracking-wide transition-colors shadow-lg shadow-[#1769FF]/25 whitespace-nowrap"
                >
                  <span>ACEDER AO ORION TRADER BOT</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              ) : (
                <Link
                  to="/dashboard/subscription"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{data.verification.reason === 'EXPIRED' ? 'Renovar assinatura' : 'Escolher plano'}</span>
                </Link>
              )}
            </div>
          </section>

          {/* Warning Banner when Expired or Suspended */}
          {!data.verification.accessGranted && (
            <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
                <div className="text-sm space-y-0.5">
                  <p className="font-semibold text-white">
                    {data.verification.reason === 'EXPIRED'
                      ? 'Assinatura expirada — acesso ao robô bloqueado'
                      : data.verification.reason === 'SUSPENDED_USER' ||
                        data.verification.reason === 'SUSPENDED_SUBSCRIPTION'
                      ? 'Acesso à plataforma ORION ACCESS suspenso'
                      : 'Acesso ao Orion Trader Bot indisponível'}
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    {data.verification.reason === 'SUSPENDED_USER'
                      ? 'Esta suspensão controla o acesso à plataforma ORION ACCESS e não altera contas externas independentes.'
                      : 'Regularize ou renove a sua assinatura para reativar o acesso direto no painel.'}
                  </p>
                </div>
              </div>
              {data.verification.reason !== 'SUSPENDED_USER' && (
                <Link
                  to="/dashboard/subscription"
                  className="px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap text-center"
                >
                  Renovar agora
                </Link>
              )}
            </div>
          )}

          {/* Recent Payments Summary */}
          <section className="orion-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Últimos pagamentos</h3>
              <Link to="/dashboard/payments" className="text-xs text-[#00A8FF] hover:underline">
                Ver histórico completo
              </Link>
            </div>

            {data.payments.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">
                Ainda não registou nenhum pedido de pagamento.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-400/15 text-xs text-[#94A3B8]">
                      <th className="py-2.5 pr-4 font-medium">Data</th>
                      <th className="py-2.5 pr-4 font-medium">ID Pagamento</th>
                      <th className="py-2.5 pr-4 font-medium">Valor</th>
                      <th className="py-2.5 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-400/10">
                    {data.payments.slice(0, 5).map((p) => (
                      <tr key={p.id} className="h-11">
                        <td className="py-2 pr-4 font-mono tabular-nums text-xs text-[#94A3B8]">
                          {formatDatePt(p.createdAt)}
                        </td>
                        <td className="py-2 pr-4 font-mono text-xs text-white">{p.id}</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-white">
                          {formatMoney(p.amount, p.currency)}
                        </td>
                        <td className="py-2">
                          <StatusIndicator status={p.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 2. /dashboard/robot Dedicated Access Gate Page ──────────────────────────
export function ClientRobotPage() {
  const { data, loading, error, reload } = useClientDashboard();
  const [verifying, setVerifying] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [verifiedUrl, setVerifiedUrl] = useState<string | null>(null);

  const handleServerCheck = async () => {
    setGateError(null);
    setVerifying(true);
    try {
      const res = await apiRequest<{ authorized: boolean; url: string }>('/api/client/robot-access', {
        method: 'POST',
      });
      setVerifiedUrl(res.url);
      await reload();
    } catch (err) {
      setGateError(err instanceof Error ? err.message : 'Acesso não autorizado.');
    } finally {
      setVerifying(false);
    }
  };

  const botUrl = verifiedUrl || data?.verification.botUrl;

  return (
    <DashboardShell
      title="Acesso ao Orion Trader Bot"
      subtitle="Ligação segura ao ambiente externo do robô."
      navItems={CLIENT_NAV_ITEMS}
      mobileQuickItems={CLIENT_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-56 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6 max-w-3xl">
          <div className="orion-card rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">Estado da Permissão de Acesso</h2>
                <p className="text-sm text-[#94A3B8]">
                  Validação em tempo real no servidor antes da abertura da ligação externa.
                </p>
              </div>
              <StatusIndicator status={data.verification.effectiveStatus} />
            </div>

            {gateError && (
              <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
                {gateError}
              </div>
            )}

            {data.verification.accessGranted && botUrl ? (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#16C784]/10 border border-[#16C784]/30 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#16C784] shrink-0 mt-0.5" />
                  <div className="text-sm space-y-1">
                    <p className="font-semibold text-white">Assinatura verificada e ativa</p>
                    <p className="text-xs text-[#94A3B8]">
                      Plano <strong className="text-white">{data.verification.plan?.name}</strong> válido até{' '}
                      <span className="font-mono tabular-nums text-white">
                        {formatDatePt(data.verification.subscription?.expirationDate)}
                      </span>{' '}
                      ({data.verification.remainingDays} dias restantes).
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={botUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void apiRequest('/api/client/robot-access', { method: 'POST' }).catch(() => undefined);
                    }}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-bold tracking-wide transition-colors"
                  >
                    <span>ACEDER AO ORION TRADER BOT</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>

                  <button
                    type="button"
                    disabled={verifying}
                    onClick={handleServerCheck}
                    className="px-4 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-slate-400/20 text-sm font-medium text-white cursor-pointer"
                  >
                    {verifying ? 'A verificar...' : 'Revalidar assinatura no servidor'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
                  <div className="text-sm space-y-1">
                    <p className="font-semibold text-white">Acesso bloqueado neste momento</p>
                    <p className="text-xs text-[#94A3B8]">
                      A ligação para o Orion Trader Bot só é disponibilizada com uma assinatura ativa e conta em estado regular.
                    </p>
                  </div>
                </div>

                <Link
                  to="/dashboard/subscription"
                  className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold transition-colors"
                >
                  Ativar ou renovar assinatura
                </Link>
              </div>
            )}
          </div>

          <div className="orion-card rounded-xl p-5 text-xs text-[#94A3B8] space-y-1.5 leading-relaxed">
            <p className="font-semibold text-white text-sm">Nota de Segurança e Privacidade</p>
            <p>
              A ORION ACCESS não solicita, recolhe nem armazena palavras-passe ou credenciais da Broker QX. O acesso ao ambiente externo do robô decorre diretamente no domínio oficial{' '}
              <span className="text-white font-mono">oriontraderbot.app</span>.
            </p>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 3. /dashboard/subscription (Current Plan + Choose/Renew) ───────────────
export function ClientSubscriptionPage() {
  const { data, loading, error, reload } = useClientDashboard();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [txRef, setTxRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const preselect = searchParams.get('select');
    if (preselect) setSelectedPlanId(preselect);
  }, [searchParams]);

  const selectedPlan: Plan | undefined = useMemo(
    () => data?.plans.find((p) => p.id === selectedPlanId) || data?.plans[0],
    [data, selectedPlanId]
  );

  const handleCreatePayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setActionError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ payment: Payment }>('/api/client/payments', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlan.id,
          transactionReference: txRef.trim(),
        }),
      });
      await reload();
      navigate(`/dashboard/payments?highlight=${encodeURIComponent(res.payment.id)}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao criar pedido de pagamento.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell
      title="Minha Assinatura"
      subtitle="Consulte a validade atual e contrate ou renove o seu plano."
      navItems={CLIENT_NAV_ITEMS}
      mobileQuickItems={CLIENT_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          {/* Current Subscription Card */}
          <section className="orion-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Assinatura Atual</h2>
                <p className="text-xs text-[#94A3B8]">
                  As datas e validade são calculadas exclusivamente pelo servidor após confirmação do pagamento.
                </p>
              </div>
              <StatusIndicator status={data.verification.effectiveStatus} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs text-[#94A3B8]">Plano</p>
                <p className="font-semibold text-white mt-1">
                  {data.verification.plan?.name || 'Sem plano ativo'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Início</p>
                <p className="font-mono tabular-nums text-white mt-1">
                  {formatDatePt(data.verification.subscription?.startDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Expiração</p>
                <p className="font-mono tabular-nums text-white mt-1">
                  {formatDatePt(data.verification.subscription?.expirationDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Dias restantes</p>
                <p className="font-mono tabular-nums text-white mt-1">
                  {data.verification.accessGranted ? `${data.verification.remainingDays} dias` : '0 dias'}
                </p>
              </div>
            </div>
          </section>

          {/* Choose or Renew Plan */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                {data.verification.subscription ? 'Renovar ou Alterar Plano' : 'Contratar Novo Plano'}
              </h2>
              <p className="text-sm text-[#94A3B8]">
                Ao selecionar um plano, será criado um pedido de pagamento pendente com as instruções configuradas pela administração.
              </p>
            </div>

            {actionError && (
              <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
                {actionError}
              </div>
            )}

            {data.plans.length === 0 ? (
              <div className="orion-card rounded-xl p-6 text-sm text-[#94A3B8]">
                Não existem planos ativos disponíveis no momento. Contacte o suporte ({data.settings.supportEmail}).
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {data.plans.map((plan) => {
                    const isSelected = selectedPlan?.id === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`text-left orion-card rounded-xl p-5 space-y-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#00A8FF] bg-[#1769FF]/10'
                            : 'hover:border-slate-400/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-semibold text-white">{plan.name}</h3>
                            <p className="text-xs text-[#94A3B8] tabular-nums">
                              {plan.durationDays} dias de acesso
                            </p>
                          </div>
                          <span className="font-mono tabular-nums font-bold text-white">
                            {formatMoney(plan.price, plan.currency)}
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8]">{plan.description}</p>
                        <ul className="space-y-1.5 pt-1">
                          {plan.benefits.map((b, i) => (
                            <li key={i} className="text-xs text-white/90 flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#16C784] shrink-0 mt-0.5" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </button>
                    );
                  })}
                </div>

                {selectedPlan && (
                  <form onSubmit={handleCreatePayment} className="orion-card rounded-xl p-6 space-y-4 h-fit">
                    <h3 className="text-base font-semibold text-white">Resumo do Pedido</h3>
                    <div className="space-y-2 text-sm border-b border-slate-400/15 pb-4">
                      <div className="flex justify-between">
                        <span className="text-[#94A3B8]">Plano</span>
                        <span className="font-medium text-white">{selectedPlan.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#94A3B8]">Duração</span>
                        <span className="font-mono tabular-nums text-white">{selectedPlan.durationDays} dias</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#94A3B8]">Total a pagar</span>
                        <span className="font-mono tabular-nums font-bold text-[#00A8FF]">
                          {formatMoney(selectedPlan.price, selectedPlan.currency)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="tx-ref-init" className="block text-xs font-medium text-white">
                        Referência da transação (opcional agora)
                      </label>
                      <input
                        id="tx-ref-init"
                        type="text"
                        maxLength={140}
                        value={txRef}
                        onChange={(e) => setTxRef(e.target.value)}
                        placeholder="Pode enviar o comprovativo no passo seguinte"
                        className="w-full h-10 px-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || data.profile.status === 'SUSPENDED'}
                      className="w-full h-11 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {submitting ? 'A gerar pedido...' : 'Gerar pedido de pagamento'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 4. /dashboard/payments (Instructions, Proof Upload, History) ────────────
export function ClientPaymentsPage() {
  const { data, loading, error, reload } = useClientDashboard();
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get('highlight');

  const [activePaymentId, setActivePaymentId] = useState<string | null>(null);
  const [txRef, setTxRef] = useState('');
  const [fileData, setFileData] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [proofPreview, setProofPreview] = useState<{ url: string; contentType: string } | null>(null);

  useEffect(() => {
    if (highlightId) {
      setActivePaymentId(highlightId);
    } else if (data) {
      const firstPending = data.payments.find((p) => p.status === 'PENDING');
      if (firstPending) setActivePaymentId(firstPending.id);
    }
  }, [highlightId, data]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'O ficheiro excede o limite máximo de 5 MB.' });
      return;
    }
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setFeedback({ type: 'err', text: 'Formato inválido. Utilize PNG, JPG, WEBP ou PDF.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileData({
        base64: String(reader.result || ''),
        mimeType: file.type,
        name: file.name,
      });
      setFeedback(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitProof = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePaymentId) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiRequest(`/api/client/payments/${encodeURIComponent(activePaymentId)}/proof`, {
        method: 'POST',
        body: JSON.stringify({
          transactionReference: txRef.trim(),
          fileBase64: fileData?.base64,
          mimeType: fileData?.mimeType,
        }),
      });
      setTxRef('');
      setFileData(null);
      setFeedback({
        type: 'ok',
        text: 'Comprovativo submetido com sucesso. A administração irá analisar o pagamento.',
      });
      await reload();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao enviar comprovativo.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPayment = async (paymentId: string) => {
    setFeedback(null);
    try {
      await apiRequest(`/api/client/payments/${encodeURIComponent(paymentId)}/cancel`, {
        method: 'POST',
      });
      await reload();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao cancelar pagamento.',
      });
    }
  };

  const openProof = async (proofUrl: string) => {
    try {
      const res = await fetchProtectedProofBlobUrl(proofUrl);
      setProofPreview({ url: res.objectUrl, contentType: res.contentType });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível abrir o comprovativo.',
      });
    }
  };

  const selectedPending = data?.payments.find((p) => p.id === activePaymentId && p.status === 'PENDING');

  return (
    <DashboardShell
      title="Pagamentos e Comprovativos"
      subtitle="Consulte instruções de pagamento, envie comprovativos e acompanhe aprovações."
      navItems={CLIENT_NAV_ITEMS}
      mobileQuickItems={CLIENT_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          {feedback && (
            <div
              className={`p-3.5 rounded-lg border text-sm ${
                feedback.type === 'ok'
                  ? 'bg-[#16C784]/10 border-[#16C784]/30 text-[#16C784]'
                  : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#EF4444]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Admin Payment Instructions + Upload Form for Pending Payment */}
          {selectedPending && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="orion-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Instruções de Pagamento</h2>
                  <span className="text-xs font-mono text-[#00A8FF]">{selectedPending.id}</span>
                </div>
                <div className="p-4 rounded-xl bg-[#070B14] border border-slate-400/15 text-sm text-white/90 whitespace-pre-wrap leading-relaxed">
                  {data.settings.paymentInstructions}
                </div>
                <div className="flex items-center justify-between text-sm pt-1">
                  <span className="text-[#94A3B8]">Montante exato:</span>
                  <span className="font-mono tabular-nums font-bold text-white">
                    {formatMoney(selectedPending.amount, selectedPending.currency)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmitProof} className="orion-card rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-white">Enviar Comprovativo</h2>

                <div className="space-y-1.5">
                  <label htmlFor="proof-tx-ref" className="block text-xs font-medium text-white">
                    Referência da transação
                  </label>
                  <input
                    id="proof-tx-ref"
                    type="text"
                    maxLength={140}
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder={selectedPending.transactionReference || 'Ex.: TRF-2026-99812'}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="proof-file" className="block text-xs font-medium text-white">
                    Ficheiro do comprovativo (PNG, JPG, WEBP ou PDF, máx. 5 MB)
                  </label>
                  <label
                    htmlFor="proof-file"
                    className="flex items-center justify-center gap-2 h-24 rounded-xl border border-dashed border-slate-400/30 bg-[#070B14]/60 hover:border-[#00A8FF] cursor-pointer px-4 text-center"
                  >
                    <Upload className="w-4 h-4 text-[#00A8FF] shrink-0" />
                    <span className="text-xs text-[#94A3B8] truncate">
                      {fileData ? fileData.name : 'Clique para selecionar imagem ou PDF do comprovativo'}
                    </span>
                    <input
                      id="proof-file"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {submitting ? 'A enviar...' : 'Submeter comprovativo para análise'}
                </button>
              </form>
            </div>
          )}

          {/* Payment History Table */}
          <section className="orion-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Histórico de Pagamentos</h2>
              <Link
                to="/dashboard/subscription"
                className="px-3.5 py-2 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-xs font-semibold transition-colors"
              >
                Novo pedido
              </Link>
            </div>

            {data.payments.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">Sem registos de pagamento até ao momento.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-400/15 text-xs text-[#94A3B8]">
                      <th className="py-3 pr-4 font-medium">Data</th>
                      <th className="py-3 pr-4 font-medium">ID</th>
                      <th className="py-3 pr-4 font-medium">Valor</th>
                      <th className="py-3 pr-4 font-medium">Referência</th>
                      <th className="py-3 pr-4 font-medium">Estado</th>
                      <th className="py-3 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-400/10">
                    {data.payments.map((p) => (
                      <tr key={p.id} className="align-middle">
                        <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[#94A3B8]">
                          {formatDateTimePt(p.createdAt)}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-white">{p.id}</td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-white">
                          {formatMoney(p.amount, p.currency)}
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#94A3B8] max-w-[180px] truncate">
                          {p.transactionReference || '—'}
                          {p.rejectionReason && (
                            <span className="block text-[#EF4444] mt-0.5">Motivo: {p.rejectionReason}</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusIndicator status={p.status} />
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          {p.proofUrl && (
                            <button
                              type="button"
                              onClick={() => void openProof(p.proofUrl)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-white cursor-pointer"
                            >
                              <FileCheck className="w-3.5 h-3.5 text-[#00A8FF]" />
                              <span>Ver comprovativo</span>
                            </button>
                          )}
                          {p.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setActivePaymentId(p.id)}
                                className="px-2.5 py-1.5 rounded-md bg-[#1769FF]/20 hover:bg-[#1769FF]/30 text-xs text-[#00A8FF] cursor-pointer"
                              >
                                Enviar prova
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCancelPayment(p.id)}
                                className="px-2.5 py-1.5 rounded-md bg-[#EF4444]/10 hover:bg-[#EF4444]/20 text-xs text-[#EF4444] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Proof Modal */}
      {proofPreview && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="orion-card rounded-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Comprovativo Submetido</h3>
              <button
                type="button"
                onClick={() => {
                  if (proofPreview.url.startsWith('blob:')) URL.revokeObjectURL(proofPreview.url);
                  setProofPreview(null);
                }}
                className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {proofPreview.contentType === 'application/pdf' ? (
              <iframe title="Comprovativo PDF" src={proofPreview.url} className="w-full h-[65vh] rounded-lg bg-white" />
            ) : proofPreview.contentType === 'external' ? (
              <a
                href={proofPreview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-[#00A8FF] underline"
              >
                Abrir ligação do comprovativo <ExternalLink className="w-4 h-4" />
              </a>
            ) : (
              <img
                src={proofPreview.url}
                alt="Comprovativo de pagamento"
                className="max-h-[65vh] mx-auto rounded-lg object-contain"
              />
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 5. /dashboard/profile (Profile + Help & Support) ────────────────────────
export function ClientProfilePage() {
  const { firebaseUser, refreshProfile } = useAuth();
  const { data, loading, error, reload } = useClientDashboard();

  const [fullName, setFullName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (data?.profile.fullName) setFullName(data.profile.fullName);
  }, [data]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      await apiRequest('/api/client/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName }),
      });
      await Promise.all([refreshProfile(), reload()]);
      setMessage({ type: 'ok', text: 'Nome atualizado com sucesso.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao atualizar perfil.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      title="Meu Perfil e Suporte"
      subtitle="Gerir os dados da conta e contactar a equipa de apoio."
      navItems={CLIENT_NAV_ITEMS}
      mobileQuickItems={CLIENT_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-56 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSave} className="orion-card rounded-2xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-white">Dados Pessoais</h2>

            {message && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  message.type === 'ok'
                    ? 'bg-[#16C784]/10 border-[#16C784]/30 text-[#16C784]'
                    : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#EF4444]'
                }`}
              >
                {message.text}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="profile-name" className="block text-xs font-medium text-white">
                Nome completo
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#00A8FF]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">Email</label>
              <input
                type="text"
                disabled
                value={data.profile.email}
                className="w-full h-11 px-3.5 rounded-lg bg-[#070B14]/60 border border-slate-400/10 text-sm text-[#94A3B8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm pt-1">
              <div>
                <p className="text-xs text-[#94A3B8]">Estado da conta</p>
                <div className="mt-1">
                  <StatusIndicator status={data.profile.status} />
                </div>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Email verificado</p>
                <p className="text-xs font-medium text-white mt-1">
                  {firebaseUser?.emailVerified ? 'Verificado' : 'Pendente'}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {saving ? 'A guardar...' : 'Guardar alterações'}
            </button>
          </form>

          <div className="orion-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <HelpCircle className="w-5 h-5 text-[#00A8FF]" />
              <h2 className="text-base font-semibold text-white">Ajuda e Suporte</h2>
            </div>

            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Para questões sobre validação de pagamentos, renovações ou estado da sua conta na plataforma {data.settings.platformName}, contacte diretamente a nossa equipa:
            </p>

            <div className="p-4 rounded-xl bg-[#070B14] border border-slate-400/15 space-y-1">
              <p className="text-xs text-[#94A3B8]">Email de suporte oficial</p>
              <a
                href={`mailto:${data.settings.supportEmail}`}
                className="text-sm font-medium text-[#00A8FF] hover:underline"
              >
                {data.settings.supportEmail}
              </a>
            </div>

            <div className="space-y-2 text-xs text-[#94A3B8] leading-relaxed">
              <p className="font-semibold text-white text-sm">Informações importantes</p>
              <p>
                • A ativação de planos por pagamento manual ocorre após conferência do comprovativo pelo administrador.
              </p>
              <p>
                • O botão de acesso ao Orion Trader Bot fica disponível automaticamente no painel assim que a assinatura estiver ativa.
              </p>
              <p>
                • A plataforma ORION ACCESS nunca pede a sua palavra-passe da Broker QX.
              </p>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
