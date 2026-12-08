import {
  Activity,
  Calendar,
  Check,
  CreditCard,
  FileCheck,
  History,
  LayoutDashboard,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  StatusIndicator,
  formatDatePt,
  formatDateTimePt,
  formatMoney,
} from '../components/BrandMark';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { apiRequest, fetchProtectedProofBlobUrl } from '../lib/apiClient';
import type {
  AdminOverviewPayload,
  Payment,
  Plan,
  PlatformSettings,
  SubscriptionStatus,
  UserProfile,
} from '../types/domain';

const ADMIN_NAV_ITEMS: NavItem[] = [
  { to: '/admin', label: 'Visão geral', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/admin/users', label: 'Clientes', icon: <Users className="w-4 h-4" /> },
  { to: '/admin/subscriptions', label: 'Assinaturas', icon: <Calendar className="w-4 h-4" /> },
  { to: '/admin/plans', label: 'Planos', icon: <Sliders className="w-4 h-4" /> },
  { to: '/admin/payments', label: 'Pagamentos', icon: <CreditCard className="w-4 h-4" />, end: true },
  { to: '/admin/payments?tab=proofs', label: 'Comprovativos', icon: <FileCheck className="w-4 h-4" /> },
  { to: '/admin/logs', label: 'Histórico', icon: <History className="w-4 h-4" /> },
  { to: '/admin/settings', label: 'Configurações', icon: <Settings className="w-4 h-4" /> },
];

const ADMIN_MOBILE_ITEMS: NavItem[] = [
  { to: '/admin', label: 'Geral', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/admin/users', label: 'Clientes', icon: <Users className="w-4 h-4" /> },
  { to: '/admin/payments', label: 'Pagamentos', icon: <CreditCard className="w-4 h-4" /> },
  { to: '/admin/plans', label: 'Planos', icon: <Sliders className="w-4 h-4" /> },
  { to: '/admin/settings', label: 'Config.', icon: <Settings className="w-4 h-4" /> },
];

function useAdminOverview() {
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const res = await apiRequest<AdminOverviewPayload>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados administrativos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}

// ─── 1. /admin Overview ──────────────────────────────────────────────────────
export function AdminOverviewPage() {
  const { data, loading, error, reload } = useAdminOverview();

  return (
    <DashboardShell
      title="Administração — Visão Geral"
      subtitle="Indicadores reais da plataforma, pagamentos pendentes e auditoria."
      navItems={ADMIN_NAV_ITEMS}
      mobileQuickItems={ADMIN_MOBILE_ITEMS}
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
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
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
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <div className="orion-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#94A3B8]">Total de clientes</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white">
                {data.metrics.totalClients}
              </p>
            </div>
            <div className="orion-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#94A3B8]">Clientes ativos</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#16C784]">
                {data.metrics.activeClients}
              </p>
            </div>
            <div className="orion-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#94A3B8]">Assinaturas ativas</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#00A8FF]">
                {data.metrics.activeSubscriptions}
              </p>
            </div>
            <div className="orion-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#94A3B8]">Assinaturas expiradas</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#EF4444]">
                {data.metrics.expiredSubscriptions}
              </p>
            </div>
            <div className="orion-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#94A3B8]">Pagamentos pendentes</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#00A8FF]">
                {data.metrics.pendingPayments}
              </p>
            </div>
            <div className="orion-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#94A3B8]">Receita confirmada</p>
              <div className="space-y-0.5">
                {Object.keys(data.metrics.confirmedRevenue).length === 0 ? (
                  <p className="text-2xl font-bold font-mono tabular-nums text-white">
                    {formatMoney(0, data.settings.currency)}
                  </p>
                ) : (
                  Object.entries(data.metrics.confirmedRevenue).map(([curr, sum]) => (
                    <p key={curr} className="text-xl font-bold font-mono tabular-nums text-[#16C784]">
                      {formatMoney(sum, curr)}
                    </p>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="orion-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">Pagamentos pendentes de aprovação</h2>
                <Link to="/admin/payments" className="text-xs text-[#00A8FF] hover:underline">
                  Gerir pagamentos
                </Link>
              </div>
              {data.payments.filter((p) => p.status === 'PENDING').length === 0 ? (
                <p className="text-sm text-[#94A3B8]">Nenhum pagamento pendente neste momento.</p>
              ) : (
                <div className="divide-y divide-slate-400/10">
                  {data.payments
                    .filter((p) => p.status === 'PENDING')
                    .slice(0, 6)
                    .map((p) => {
                      const u = data.users.find((x) => x.uid === p.userId);
                      return (
                        <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-white truncate">{u?.fullName || p.userId}</p>
                            <p className="text-xs text-[#94A3B8] font-mono">{p.id}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono tabular-nums font-semibold text-white">
                              {formatMoney(p.amount, p.currency)}
                            </p>
                            <p className="text-xs text-[#94A3B8]">{formatDatePt(p.createdAt)}</p>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>

            <section className="orion-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">Registos recentes</h2>
                <Link to="/admin/logs" className="text-xs text-[#00A8FF] hover:underline">
                  Ver histórico completo
                </Link>
              </div>
              {data.accessLogs.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">Sem eventos registados.</p>
              ) : (
                <div className="divide-y divide-slate-400/10">
                  {data.accessLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Activity className="w-3.5 h-3.5 text-[#00A8FF] shrink-0" />
                        <span className="font-mono text-white truncate">{log.action}</span>
                      </div>
                      <span className="font-mono tabular-nums text-[#94A3B8] shrink-0">
                        {formatDateTimePt(log.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 2. /admin/users (Clients Management) ────────────────────────────────────
export function AdminUsersPage() {
  const { data, loading, error, reload } = useAdminOverview();
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.users.filter(
      (u) =>
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [data, search]);

  const handleToggleStatus = async (user: UserProfile) => {
    setFeedback(null);
    setBusyUid(user.uid);
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(user.uid)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await reload();
      if (selectedUser?.uid === user.uid) {
        setSelectedUser({ ...user, status: nextStatus });
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao alterar estado.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <DashboardShell
      title="Gestão de Clientes"
      subtitle="Pesquise contas, consulte assinaturas e controle o acesso à plataforma ORION ACCESS."
      navItems={ADMIN_NAV_ITEMS}
      mobileQuickItems={ADMIN_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-5">
          {feedback && (
            <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
              {feedback}
            </div>
          )}

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por nome ou email..."
              className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#101827] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
            />
          </div>

          <div className="orion-card rounded-2xl p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-400/15 text-xs text-[#94A3B8]">
                  <th className="py-3 pr-4 font-medium">Nome</th>
                  <th className="py-3 pr-4 font-medium">Email</th>
                  <th className="py-3 pr-4 font-medium">Perfil</th>
                  <th className="py-3 pr-4 font-medium">Estado</th>
                  <th className="py-3 pr-4 font-medium">Registo</th>
                  <th className="py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400/10">
                {filteredUsers.map((u) => (
                  <tr key={u.uid} className="align-middle">
                    <td className="py-3 pr-4 font-medium text-white">{u.fullName}</td>
                    <td className="py-3 pr-4 text-[#94A3B8]">{u.email}</td>
                    <td className="py-3 pr-4 text-xs font-mono text-white/80">{u.role}</td>
                    <td className="py-3 pr-4">
                      <StatusIndicator status={u.status} />
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[#94A3B8]">
                      {formatDatePt(u.createdAt)}
                    </td>
                    <td className="py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-white cursor-pointer"
                      >
                        Consultar
                      </button>
                      {u.role !== 'ADMIN' && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleToggleStatus(u)}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                            u.status === 'ACTIVE'
                              ? 'bg-[#EF4444]/15 hover:bg-[#EF4444]/25 text-[#EF4444]'
                              : 'bg-[#16C784]/15 hover:bg-[#16C784]/25 text-[#16C784]'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Suspender acesso' : 'Reativar acesso'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Client Detail Modal */}
      {selectedUser && data && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="orion-card rounded-2xl max-w-2xl w-full p-6 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-400/15 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">{selectedUser.fullName}</h3>
                <p className="text-xs text-[#94A3B8]">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-white">Assinaturas do cliente</h4>
              {data.subscriptions.filter((s) => s.userId === selectedUser.uid).length === 0 ? (
                <p className="text-xs text-[#94A3B8]">Sem assinaturas registadas.</p>
              ) : (
                <div className="space-y-2">
                  {data.subscriptions
                    .filter((s) => s.userId === selectedUser.uid)
                    .map((s) => {
                      const plan = data.plans.find((p) => p.id === s.planId);
                      return (
                        <div
                          key={s.id}
                          className="p-3 rounded-lg bg-[#070B14] border border-slate-400/15 flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-semibold text-white">{plan?.name || s.planId}</p>
                            <p className="text-[#94A3B8] font-mono tabular-nums">
                              {formatDatePt(s.startDate)} → {formatDatePt(s.expirationDate)}
                            </p>
                          </div>
                          <StatusIndicator status={s.status} />
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-white">Histórico de pagamentos</h4>
              {data.payments.filter((p) => p.userId === selectedUser.uid).length === 0 ? (
                <p className="text-xs text-[#94A3B8]">Sem pagamentos registados.</p>
              ) : (
                <div className="space-y-2">
                  {data.payments
                    .filter((p) => p.userId === selectedUser.uid)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-lg bg-[#070B14] border border-slate-400/15 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-mono text-white">{p.id}</p>
                          <p className="text-[#94A3B8]">{formatDateTimePt(p.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono tabular-nums text-white">
                            {formatMoney(p.amount, p.currency)}
                          </p>
                          <StatusIndicator status={p.status} />
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 3. /admin/subscriptions ─────────────────────────────────────────────────
export function AdminSubscriptionsPage() {
  const { data, loading, error, reload } = useAdminOverview();
  const [filter, setFilter] = useState<'ALL' | SubscriptionStatus>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.subscriptions.filter((s) => filter === 'ALL' || s.status === filter);
  }, [data, filter]);

  const handleUpdateStatus = async (subId: string, status: SubscriptionStatus) => {
    setBusyId(subId);
    try {
      await apiRequest(`/api/admin/subscriptions/${encodeURIComponent(subId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await reload();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell
      title="Gestão de Assinaturas"
      subtitle="Acompanhe validades, suspenda ou reative assinaturas."
      navItems={ADMIN_NAV_ITEMS}
      mobileQuickItems={ADMIN_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-5">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#101827] border border-slate-400/15">
            {(['ALL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'CANCELLED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  filter === tab ? 'bg-[#1769FF] text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab === 'ALL'
                  ? 'Todas'
                  : tab === 'ACTIVE'
                  ? 'Ativas'
                  : tab === 'EXPIRED'
                  ? 'Expiradas'
                  : tab === 'SUSPENDED'
                  ? 'Suspensas'
                  : 'Canceladas'}
              </button>
            ))}
          </div>

          <div className="orion-card rounded-2xl p-6 overflow-x-auto">
            {filtered.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">Nenhuma assinatura encontrada para este filtro.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-400/15 text-xs text-[#94A3B8]">
                    <th className="py-3 pr-4 font-medium">Cliente</th>
                    <th className="py-3 pr-4 font-medium">Plano</th>
                    <th className="py-3 pr-4 font-medium">Início</th>
                    <th className="py-3 pr-4 font-medium">Expiração</th>
                    <th className="py-3 pr-4 font-medium">Estado</th>
                    <th className="py-3 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-400/10">
                  {filtered.map((s) => {
                    const user = data.users.find((u) => u.uid === s.userId);
                    const plan = data.plans.find((p) => p.id === s.planId);
                    return (
                      <tr key={s.id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-white">{user?.fullName || s.userId}</p>
                          <p className="text-xs text-[#94A3B8]">{user?.email || ''}</p>
                        </td>
                        <td className="py-3 pr-4 text-white">{plan?.name || s.planId}</td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[#94A3B8]">
                          {formatDatePt(s.startDate)}
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-xs text-white">
                          {formatDatePt(s.expirationDate)}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusIndicator status={s.status} />
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          {s.status === 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={busyId === s.id}
                              onClick={() => void handleUpdateStatus(s.id, 'SUSPENDED')}
                              className="px-2.5 py-1.5 rounded-md bg-[#EF4444]/15 hover:bg-[#EF4444]/25 text-xs text-[#EF4444] cursor-pointer"
                            >
                              Suspender
                            </button>
                          )}
                          {s.status === 'SUSPENDED' && (
                            <button
                              type="button"
                              disabled={busyId === s.id}
                              onClick={() => void handleUpdateStatus(s.id, 'ACTIVE')}
                              className="px-2.5 py-1.5 rounded-md bg-[#16C784]/15 hover:bg-[#16C784]/25 text-xs text-[#16C784] cursor-pointer"
                            >
                              Reativar
                            </button>
                          )}
                          {s.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              disabled={busyId === s.id}
                              onClick={() => void handleUpdateStatus(s.id, 'CANCELLED')}
                              className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#94A3B8] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 4. /admin/plans ─────────────────────────────────────────────────────────
export function AdminPlansPage() {
  const { data, loading, error, reload } = useAdminOverview();
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('49');
  const [currency, setCurrency] = useState('EUR');
  const [durationDays, setDurationDays] = useState('30');
  const [benefitsText, setBenefitsText] = useState(
    'Acesso direto ao Orion Trader Bot\nGestão centralizada no painel'
  );
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingPlan(null);
    setName('');
    setDescription('');
    setPrice('49');
    setCurrency(data?.settings.currency || 'EUR');
    setDurationDays('30');
    setBenefitsText('Acesso direto ao Orion Trader Bot\nGestão centralizada no painel');
    setActive(true);
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (plan: Plan) => {
    setEditingPlan(plan);
    setName(plan.name);
    setDescription(plan.description);
    setPrice(String(plan.price));
    setCurrency(plan.currency);
    setDurationDays(String(plan.durationDays));
    setBenefitsText(plan.benefits.join('\n'));
    setActive(plan.active);
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    const benefits = benefitsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    try {
      if (editingPlan) {
        await apiRequest(`/api/admin/plans/${encodeURIComponent(editingPlan.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            description,
            price: Number(price),
            currency,
            durationDays: Number(durationDays),
            active,
            benefits,
          }),
        });
      } else {
        await apiRequest('/api/admin/plans', {
          method: 'POST',
          body: JSON.stringify({
            name,
            description,
            price: Number(price),
            currency,
            durationDays: Number(durationDays),
            active,
            benefits,
          }),
        });
      }
      setShowForm(false);
      await reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao guardar plano.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (plan: Plan) => {
    await apiRequest(`/api/admin/plans/${encodeURIComponent(plan.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !plan.active }),
    });
    await reload();
  };

  const handleSeedStarterPlans = async () => {
    setSaving(true);
    try {
      await apiRequest('/api/admin/plans/seed-defaults', { method: 'POST' });
      await reload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      title="Gestão de Planos"
      subtitle="Configure preços, moedas, durações e benefícios das assinaturas."
      navItems={ADMIN_NAV_ITEMS}
      mobileQuickItems={ADMIN_MOBILE_ITEMS}
      headerAction={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-xs font-semibold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Novo plano</span>
        </button>
      }
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <div className="lg:hidden">
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1769FF] text-sm font-semibold text-white"
            >
              <Plus className="w-4 h-4" />
              <span>Novo plano</span>
            </button>
          </div>

          {data.plans.length === 0 ? (
            <div className="orion-card rounded-2xl p-8 space-y-4">
              <h2 className="text-lg font-semibold text-white">Nenhum plano criado</h2>
              <p className="text-sm text-[#94A3B8] max-w-xl">
                Crie um plano personalizado ou gere 3 modelos iniciais editáveis (Mensal, Trimestral e Anual) para começar a aceitar pedidos de assinatura.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2.5 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-white text-sm font-semibold cursor-pointer"
                >
                  Criar plano personalizado
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSeedStarterPlans()}
                  className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-slate-400/20 text-white text-sm font-medium cursor-pointer"
                >
                  Criar modelos iniciais editáveis
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.plans.map((plan) => (
                <div key={plan.id} className="orion-card rounded-2xl p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                        <p className="text-xs text-[#94A3B8] tabular-nums">{plan.durationDays} dias</p>
                      </div>
                      <span
                        className={`text-xs font-medium inline-flex items-center gap-1 ${
                          plan.active ? 'text-[#16C784]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {plan.active ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                        {plan.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>

                    <p className="text-2xl font-bold font-mono tabular-nums text-white">
                      {formatMoney(plan.price, plan.currency)}
                    </p>
                    <p className="text-xs text-[#94A3B8]">{plan.description}</p>
                    <ul className="space-y-1.5">
                      {plan.benefits.map((b, i) => (
                        <li key={i} className="text-xs text-white/90 flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-[#16C784] shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-400/15">
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      className="flex-1 h-9 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-white cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(plan)}
                      className="flex-1 h-9 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-[#00A8FF] cursor-pointer"
                    >
                      {plan.active ? 'Desativar' : 'Ativar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="orion-card rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editingPlan ? `Editar Plano: ${editingPlan.name}` : 'Criar Novo Plano'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444]">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-white">Nome do plano</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Acesso Mensal"
                className="w-full h-10 px-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-white">Descrição</label>
              <textarea
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Resumo do plano para o cliente..."
                className="w-full p-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-white">Preço</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-white">Moeda</label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  placeholder="EUR"
                  className="w-full h-10 px-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-white">Duração (dias)</label>
                <input
                  type="number"
                  min="1"
                  max="3650"
                  required
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-white">
                Benefícios (um por linha)
              </label>
              <textarea
                rows={4}
                required
                value={benefitsText}
                onChange={(e) => setBenefitsText(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-xs text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <span>Plano ativo e visível para contratação</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg bg-white/5 text-xs text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] text-xs font-semibold text-white cursor-pointer"
              >
                {saving ? 'A guardar...' : 'Guardar plano'}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 5. /admin/payments (Payments & Proofs Review) ───────────────────────────
export function AdminPaymentsPage() {
  const { data, loading, error, reload } = useAdminOverview();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'all';

  const [statusFilter, setStatusFilter] = useState<'ALL' | Payment['status']>('PENDING');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<Payment | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [proofPreview, setProofPreview] = useState<{ url: string; contentType: string; id: string } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredPayments = useMemo(() => {
    if (!data) return [];
    if (tab === 'proofs') {
      return data.payments.filter((p) => Boolean(p.proofUrl || p.transactionReference));
    }
    return data.payments.filter((p) => statusFilter === 'ALL' || p.status === statusFilter);
  }, [data, tab, statusFilter]);

  const handleApprove = async (paymentId: string) => {
    setFeedback(null);
    setBusyId(paymentId);
    try {
      await apiRequest(`/api/admin/payments/${encodeURIComponent(paymentId)}/approve`, {
        method: 'POST',
      });
      await reload();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao aprovar pagamento.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectModal) return;
    setFeedback(null);
    setBusyId(rejectModal.id);
    try {
      await apiRequest(`/api/admin/payments/${encodeURIComponent(rejectModal.id)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason }),
      });
      setRejectModal(null);
      setRejectReason('');
      await reload();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao rejeitar pagamento.');
    } finally {
      setBusyId(null);
    }
  };

  const handleViewProof = async (payment: Payment) => {
    if (!payment.proofUrl) return;
    setFeedback(null);
    try {
      const res = await fetchProtectedProofBlobUrl(payment.proofUrl);
      setProofPreview({ url: res.objectUrl, contentType: res.contentType, id: payment.id });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao carregar comprovativo.');
    }
  };

  return (
    <DashboardShell
      title={tab === 'proofs' ? 'Comprovativos Submetidos' : 'Gestão de Pagamentos'}
      subtitle="Analise comprovativos e confirme pagamentos manualmente no servidor."
      navItems={ADMIN_NAV_ITEMS}
      mobileQuickItems={ADMIN_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-5">
          {feedback && (
            <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
              {feedback}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#101827] border border-slate-400/15">
              {(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'ALL'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSearchParams({});
                    setStatusFilter(s);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                    tab !== 'proofs' && statusFilter === s
                      ? 'bg-[#1769FF] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {s === 'PENDING'
                    ? 'Pendentes'
                    : s === 'APPROVED'
                    ? 'Aprovados'
                    : s === 'REJECTED'
                    ? 'Rejeitados'
                    : s === 'CANCELLED'
                    ? 'Cancelados'
                    : 'Todos'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSearchParams({ tab: 'proofs' })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  tab === 'proofs' ? 'bg-[#1769FF] text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Comprovativos
              </button>
            </div>
          </div>

          <div className="orion-card rounded-2xl p-6 overflow-x-auto">
            {filteredPayments.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">Sem registos nesta vista.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-400/15 text-xs text-[#94A3B8]">
                    <th className="py-3 pr-4 font-medium">Data</th>
                    <th className="py-3 pr-4 font-medium">Cliente</th>
                    <th className="py-3 pr-4 font-medium">Plano</th>
                    <th className="py-3 pr-4 font-medium">Valor</th>
                    <th className="py-3 pr-4 font-medium">Referência</th>
                    <th className="py-3 pr-4 font-medium">Estado</th>
                    <th className="py-3 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-400/10">
                  {filteredPayments.map((p) => {
                    const user = data.users.find((u) => u.uid === p.userId);
                    const plan = data.plans.find((pl) => pl.id === p.planId);
                    return (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[#94A3B8]">
                          {formatDateTimePt(p.createdAt)}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-white">{user?.fullName || p.userId}</p>
                          <p className="text-xs text-[#94A3B8]">{user?.email || ''}</p>
                        </td>
                        <td className="py-3 pr-4 text-white">{plan?.name || p.planId}</td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-white">
                          {formatMoney(p.amount, p.currency)}
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#94A3B8] max-w-[160px] truncate">
                          {p.transactionReference || '—'}
                          {p.rejectionReason && (
                            <span className="block text-[#EF4444]">Motivo: {p.rejectionReason}</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusIndicator status={p.status} />
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          {p.proofUrl && (
                            <button
                              type="button"
                              onClick={() => void handleViewProof(p)}
                              className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#00A8FF] cursor-pointer"
                            >
                              Ver prova
                            </button>
                          )}
                          {p.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => void handleApprove(p.id)}
                                className="px-2.5 py-1.5 rounded-md bg-[#16C784]/15 hover:bg-[#16C784]/25 text-xs font-semibold text-[#16C784] cursor-pointer"
                              >
                                {busyId === p.id ? '...' : 'Aprovar'}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => {
                                  setRejectModal(p);
                                  setRejectReason('');
                                }}
                                className="px-2.5 py-1.5 rounded-md bg-[#EF4444]/15 hover:bg-[#EF4444]/25 text-xs font-semibold text-[#EF4444] cursor-pointer"
                              >
                                Rejeitar
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleRejectSubmit} className="orion-card rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Rejeitar Pagamento ({rejectModal.id})</h3>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-white">Motivo da rejeição</label>
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={400}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ex.: Comprovativo ilegível ou montante divergente..."
                className="w-full p-3 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="px-4 py-2 rounded-lg bg-white/5 text-xs text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyId === rejectModal.id}
                className="px-4 py-2 rounded-lg bg-[#EF4444] text-xs font-semibold text-white cursor-pointer"
              >
                Confirmar rejeição
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Proof Viewer Modal */}
      {proofPreview && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="orion-card rounded-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Comprovativo ({proofPreview.id})</h3>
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
            ) : (
              <img
                src={proofPreview.url}
                alt="Comprovativo submetido"
                className="max-h-[65vh] mx-auto rounded-lg object-contain"
              />
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 6. /admin/logs (Audit History) ──────────────────────────────────────────
export function AdminLogsPage() {
  const { data, loading, error } = useAdminOverview();

  return (
    <DashboardShell
      title="Histórico e Auditoria"
      subtitle="Registo imutável de operações administrativas e acessos."
      navItems={ADMIN_NAV_ITEMS}
      mobileQuickItems={ADMIN_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <div className="orion-card rounded-2xl p-6 overflow-x-auto">
          {data.accessLogs.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">Nenhum registo de auditoria disponível.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-400/15 text-xs text-[#94A3B8]">
                  <th className="py-3 pr-4 font-medium">Data / Hora</th>
                  <th className="py-3 pr-4 font-medium">Ação</th>
                  <th className="py-3 pr-4 font-medium">Utilizador</th>
                  <th className="py-3 font-medium">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400/10">
                {data.accessLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[#94A3B8]">
                      {formatDateTimePt(log.timestamp)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#00A8FF]">{log.action}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-white">{log.userId}</td>
                    <td className="py-3 font-mono text-xs text-[#94A3B8]">
                      {Object.entries(log.metadata || {})
                        .map(([k, v]) => `${k}: ${String(v)}`)
                        .join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

// ─── 7. /admin/settings ──────────────────────────────────────────────────────
export function AdminSettingsPage() {
  const { data, loading, error, reload } = useAdminOverview();
  const [form, setForm] = useState<PlatformSettings>({
    platformName: 'ORION ACCESS',
    supportEmail: 'suporte@orionaccess.app',
    paymentInstructions: '',
    currency: 'EUR',
    maintenanceMode: false,
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (data?.settings) setForm(data.settings);
  }, [data]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      await reload();
      setFeedback({ type: 'ok', text: 'Configurações guardadas com sucesso.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao guardar configurações.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      title="Configurações da Plataforma"
      subtitle="Defina instruções de pagamento, moeda padrão, suporte e modo de manutenção."
      navItems={ADMIN_NAV_ITEMS}
      mobileQuickItems={ADMIN_MOBILE_ITEMS}
    >
      {loading && <div className="orion-card rounded-2xl p-8 h-60 animate-pulse" />}
      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {data && (
        <form onSubmit={handleSave} className="orion-card rounded-2xl p-6 max-w-2xl space-y-5">
          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs border ${
                feedback.type === 'ok'
                  ? 'bg-[#16C784]/10 border-[#16C784]/30 text-[#16C784]'
                  : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#EF4444]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-white">Nome da plataforma</label>
              <input
                type="text"
                required
                value={form.platformName}
                onChange={(e) => setForm({ ...form, platformName: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-white">Moeda padrão</label>
              <input
                type="text"
                required
                maxLength={10}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-white">Email de suporte</label>
            <input
              type="email"
              required
              value={form.supportEmail}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-white">
              Instruções de pagamento exibidas aos clientes
            </label>
            <textarea
              rows={5}
              required
              value={form.paymentInstructions}
              onChange={(e) => setForm({ ...form, paymentInstructions: e.target.value })}
              placeholder="IBAN, entidade/referência, MB WAY, carteira ou instruções bancárias..."
              className="w-full p-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-white cursor-pointer">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
            />
            <span>Ativar modo de manutenção (suspende temporariamente novos lançamentos ao robô)</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {saving ? 'A guardar...' : 'Guardar configurações'}
          </button>
        </form>
      )}
    </DashboardShell>
  );
}
