/**
 * Security Rules Specification Verification Scenarios for ORION ACCESS.
 * Documents and verifies all 12 Dirty Dozen payloads against Firestore Security Rules.
 */
export interface DirtyDozenScenario {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Privilege Escalation on User Registration',
    collection: 'users/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', fullName: 'Attacker', email: 'a@test.com', role: 'ADMIN', status: 'ACTIVE' },
  },
  {
    id: 2,
    name: 'Self-Reactivation After Suspension',
    collection: 'users/suspended_uid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'ACTIVE' },
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection',
    collection: 'users/user_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_uid', fullName: 'User', email: 'u@test.com', role: 'CLIENT', status: 'ACTIVE', isVerified: true },
  },
  {
    id: 4,
    name: 'Cross-User PII Read',
    collection: 'users/victim_uid',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 5,
    name: 'Blanket User List Scrape',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 6,
    name: 'Price Tampering on Payment Create',
    collection: 'payments/pay_tamper',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'pay_tamper', userId: 'user_uid', planId: 'pro_monthly', amount: 0.01, currency: 'EUR', status: 'PENDING' },
  },
  {
    id: 7,
    name: 'Self-Approved Payment on Create',
    collection: 'payments/pay_self',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'pay_self', userId: 'user_uid', planId: 'pro_monthly', amount: 49, currency: 'EUR', status: 'APPROVED' },
  },
  {
    id: 8,
    name: 'Client Subscription Forgery',
    collection: 'subscriptions/sub_forged',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'sub_forged', userId: 'user_uid', planId: 'pro_monthly', status: 'ACTIVE' },
  },
  {
    id: 9,
    name: 'Post-Terminal State Payment Tampering',
    collection: 'payments/pay_rejected',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'PENDING', proofUrl: 'https://evil.example/fake.png' },
  },
  {
    id: 10,
    name: 'Path Variable ID Poisoning',
    collection: `payments/${'x'.repeat(300)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'x'.repeat(300) },
  },
  {
    id: 11,
    name: 'Unverified Email Admin Spoof',
    collection: 'plans/plan_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'plan_spoof', name: 'Free Forever', price: 0 },
  },
  {
    id: 12,
    name: 'Audit Log Deletion',
    collection: 'access_logs/log_1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
];
