export type UserRole = 'CLIENT' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED';
export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'SUSPENDED';
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export const ORION_TRADER_BOT_URL = 'https://oriontraderbot.app/login/brokerqx';
export const ORION_EXTERNAL_HOME_URL = 'https://oriontraderbot.app';

// Synchronized validation bounds matching firebase-blueprint.json
export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  fullNameMin: 2,
  fullNameMax: 120,
  emailMax: 160,
  planNameMin: 2,
  planNameMax: 80,
  planDescMin: 2,
  planDescMax: 500,
  benefitMaxLength: 160,
  benefitsMaxCount: 12,
  txRefMax: 140,
  proofUrlMax: 500,
  rejectionReasonMax: 400,
  instructionsMax: 2000,
} as const;

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  durationDays: number;
  active: boolean;
  benefits: string[];
  createdAt: string;
}

export interface Subscription {
  id: string;
  userId: string;
  planId: string;
  status: SubscriptionStatus;
  startDate: string;
  expirationDate: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  userId: string;
  planId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  transactionReference: string;
  proofUrl: string;
  rejectionReason?: string;
  createdAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
}

export interface AccessLog {
  id: string;
  userId: string;
  action: string;
  timestamp: string;
  metadata: Record<string, string | number | boolean>;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  paymentInstructions: string;
  currency: string;
  maintenanceMode: boolean;
}

export interface SubscriptionVerificationResult {
  accessGranted: boolean;
  reason: 'ACTIVE' | 'NO_SUBSCRIPTION' | 'EXPIRED' | 'SUSPENDED_USER' | 'SUSPENDED_SUBSCRIPTION' | 'CANCELLED' | 'MAINTENANCE';
  effectiveStatus: SubscriptionStatus | 'NONE';
  subscription: Subscription | null;
  plan: Plan | null;
  remainingDays: number;
  botUrl: string | null;
}

export interface ClientDashboardPayload {
  profile: UserProfile;
  verification: SubscriptionVerificationResult;
  payments: Payment[];
  plans: Plan[];
  settings: PlatformSettings;
  recentLogs: AccessLog[];
}

export interface AdminOverviewPayload {
  metrics: {
    totalClients: number;
    activeClients: number;
    activeSubscriptions: number;
    expiredSubscriptions: number;
    pendingPayments: number;
    confirmedRevenue: Record<string, number>;
  };
  users: UserProfile[];
  plans: Plan[];
  subscriptions: Subscription[];
  payments: Payment[];
  accessLogs: AccessLog[];
  settings: PlatformSettings;
}
