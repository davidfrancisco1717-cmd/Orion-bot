import { AlertCircle, CheckCircle2, Clock, PauseCircle, XCircle } from 'lucide-react';
import type { PaymentStatus, SubscriptionStatus, UserStatus } from '../types/domain';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1.5" y="1.5" width="25" height="25" rx="6" fill="#101827" stroke="#1769FF" strokeWidth="1.5" />
        <path
          d="M14 6.5L20.5 14L14 21.5L7.5 14L14 6.5Z"
          stroke="#00A8FF"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="14" r="2.25" fill="#FFFFFF" />
      </svg>
      {!compact && (
        <span className="font-display text-base font-bold tracking-tight text-white">
          ORION ACCESS
        </span>
      )}
    </span>
  );
}

type AnyStatus = SubscriptionStatus | PaymentStatus | UserStatus | 'NONE';

const STATUS_META: Record<
  AnyStatus,
  { label: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  ACTIVE: { label: 'Ativa', colorClass: 'text-[#16C784]', Icon: CheckCircle2 },
  APPROVED: { label: 'Aprovado', colorClass: 'text-[#16C784]', Icon: CheckCircle2 },
  PENDING: { label: 'Pendente', colorClass: 'text-[#00A8FF]', Icon: Clock },
  EXPIRED: { label: 'Expirada', colorClass: 'text-[#EF4444]', Icon: AlertCircle },
  REJECTED: { label: 'Rejeitado', colorClass: 'text-[#EF4444]', Icon: XCircle },
  SUSPENDED: { label: 'Suspensa', colorClass: 'text-[#EF4444]', Icon: PauseCircle },
  CANCELLED: { label: 'Cancelada', colorClass: 'text-[#94A3B8]', Icon: XCircle },
  NONE: { label: 'Sem assinatura', colorClass: 'text-[#94A3B8]', Icon: AlertCircle },
};

export function StatusIndicator({ status }: { status: AnyStatus }) {
  const meta = STATUS_META[status] || STATUS_META.NONE;
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: currency || 'EUR',
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function formatDatePt(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimePt(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}
