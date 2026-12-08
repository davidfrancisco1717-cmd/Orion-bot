import {
  ORION_TRADER_BOT_URL,
  type Plan,
  type PlatformSettings,
  type Subscription,
  type SubscriptionVerificationResult,
  type UserProfile,
} from '../../src/types/domain.js';

/**
 * Central Subscription Validation Service (server-authoritative).
 * Never trusts client clocks or client-supplied status flags.
 */
export function evaluateSubscriptionAccess(params: {
  user: UserProfile;
  subscriptions: Subscription[];
  plansById: Map<string, Plan>;
  settings: PlatformSettings;
  nowMs?: number;
}): SubscriptionVerificationResult {
  const { user, subscriptions, plansById, settings, nowMs = Date.now() } = params;

  const sorted = [...subscriptions].sort(
    (a, b) => new Date(b.expirationDate).getTime() - new Date(a.expirationDate).getTime()
  );

  const latest = sorted.find((s) => s.status === 'ACTIVE') || sorted[0] || null;
  const plan = latest ? plansById.get(latest.planId) || null : null;

  if (user.status === 'SUSPENDED') {
    return {
      accessGranted: false,
      reason: 'SUSPENDED_USER',
      effectiveStatus: latest ? 'SUSPENDED' : 'NONE',
      subscription: latest,
      plan,
      remainingDays: 0,
      botUrl: null,
    };
  }

  if (!latest) {
    return {
      accessGranted: false,
      reason: 'NO_SUBSCRIPTION',
      effectiveStatus: 'NONE',
      subscription: null,
      plan: null,
      remainingDays: 0,
      botUrl: null,
    };
  }

  if (latest.status === 'SUSPENDED') {
    return {
      accessGranted: false,
      reason: 'SUSPENDED_SUBSCRIPTION',
      effectiveStatus: 'SUSPENDED',
      subscription: latest,
      plan,
      remainingDays: 0,
      botUrl: null,
    };
  }

  if (latest.status === 'CANCELLED') {
    return {
      accessGranted: false,
      reason: 'CANCELLED',
      effectiveStatus: 'CANCELLED',
      subscription: latest,
      plan,
      remainingDays: 0,
      botUrl: null,
    };
  }

  const expirationMs = new Date(latest.expirationDate).getTime();
  const isTimeExpired = Number.isNaN(expirationMs) || nowMs >= expirationMs;

  if (latest.status === 'EXPIRED' || isTimeExpired) {
    return {
      accessGranted: false,
      reason: 'EXPIRED',
      effectiveStatus: 'EXPIRED',
      subscription: { ...latest, status: 'EXPIRED' },
      plan,
      remainingDays: 0,
      botUrl: null,
    };
  }

  if (settings.maintenanceMode && user.role !== 'ADMIN') {
    return {
      accessGranted: false,
      reason: 'MAINTENANCE',
      effectiveStatus: 'ACTIVE',
      subscription: latest,
      plan,
      remainingDays: Math.max(1, Math.ceil((expirationMs - nowMs) / 86400000)),
      botUrl: null,
    };
  }

  const remainingDays = Math.max(1, Math.ceil((expirationMs - nowMs) / 86400000));

  return {
    accessGranted: true,
    reason: 'ACTIVE',
    effectiveStatus: 'ACTIVE',
    subscription: latest,
    plan,
    remainingDays,
    botUrl: ORION_TRADER_BOT_URL,
  };
}

export function computeServerSubscriptionDates(params: {
  existingActiveSubscription: Subscription | null;
  durationDays: number;
  now?: Date;
}): { startDate: Date; expirationDate: Date } {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();
  const durationMs = params.durationDays * 86400000;

  if (params.existingActiveSubscription && params.existingActiveSubscription.status === 'ACTIVE') {
    const currentExpMs = new Date(params.existingActiveSubscription.expirationDate).getTime();
    if (!Number.isNaN(currentExpMs) && currentExpMs > nowMs) {
      // Renewal extends from current expiration date
      return {
        startDate: new Date(params.existingActiveSubscription.startDate),
        expirationDate: new Date(currentExpMs + durationMs),
      };
    }
  }

  return {
    startDate: now,
    expirationDate: new Date(nowMs + durationMs),
  };
}
