import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  isConfiguredAdminEmail,
  verifyBearerToken,
  type AuthenticatedUser,
} from './server/lib/firebaseAuth.js';
import { FirestoreRestClient, SERVER_TIMESTAMP } from './server/lib/firestoreRest.js';
import {
  ExternalApiGatewayAdapter,
  getActivePaymentGateway,
} from './server/services/paymentGateway.js';
import {
  loadProofForAuthorizedRead,
  saveValidatedProofBase64,
} from './server/services/proofStorage.js';
import {
  computeServerSubscriptionDates,
  evaluateSubscriptionAccess,
} from './server/services/subscriptionService.js';
import {
  VALIDATION_LIMITS,
  type AccessLog,
  type AdminOverviewPayload,
  type ClientDashboardPayload,
  type Payment,
  type Plan,
  type PlatformSettings,
  type Subscription,
  type SubscriptionStatus,
  type UserProfile,
  type UserStatus,
} from './src/types/domain.js';

const PORT = 3000;

const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'ORION ACCESS',
  supportEmail: 'suporte@orionaccess.app',
  paymentInstructions:
    'Efetue a transferência bancária para os dados indicados pela administração, inclua o ID do pagamento na descrição e submeta a referência e o comprovativo nesta página.',
  currency: 'EUR',
  maintenanceMode: false,
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
}

function isValidDocId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= VALIDATION_LIMITS.idMaxLength &&
    VALIDATION_LIMITS.idPattern.test(id)
  );
}

async function getPlatformSettings(fsClient: FirestoreRestClient): Promise<PlatformSettings> {
  try {
    const doc = await fsClient.getDoc<PlatformSettings>('settings', 'platform');
    if (doc) return doc;
  } catch {
    // Fallback to defaults if not yet initialized
  }
  return DEFAULT_SETTINGS;
}

async function requireAuthenticated(
  req: Request,
  res: Response
): Promise<{ authUser: AuthenticatedUser; fsClient: FirestoreRestClient } | null> {
  const authUser = await verifyBearerToken(req);
  if (!authUser) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Inicie sessão novamente.' });
    return null;
  }
  const fsClient = new FirestoreRestClient(authUser.token);
  return { authUser, fsClient };
}

async function requireAdmin(
  req: Request,
  res: Response
): Promise<{
  authUser: AuthenticatedUser;
  fsClient: FirestoreRestClient;
  adminProfile: UserProfile | null;
} | null> {
  const ctx = await requireAuthenticated(req, res);
  if (!ctx) return null;

  const { authUser, fsClient } = ctx;
  const adminProfile = await fsClient.getDoc<UserProfile>('users', authUser.uid);

  const isEnvOrOwnerAdmin = isConfiguredAdminEmail(authUser.email, authUser.emailVerified);
  const isDbAdmin = adminProfile?.role === 'ADMIN' && adminProfile?.status === 'ACTIVE';

  if (!isEnvOrOwnerAdmin && !isDbAdmin) {
    res.status(403).json({ error: 'Acesso restrito a administradores autorizados.' });
    return null;
  }

  return { authUser, fsClient, adminProfile };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // ─── Health Check ────────────────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'orion-access' });
  });

  // ─── Public Bootstrap (Plans + Non-Secret Platform Settings) ─────────────────
  app.get('/api/public/bootstrap', async (_req, res) => {
    try {
      const publicClient = new FirestoreRestClient();
      const [plans, settings] = await Promise.all([
        publicClient.queryCollection<Plan>('plans', {
          where: [{ field: 'active', op: 'EQUAL', value: true }],
          limit: 50,
        }),
        getPlatformSettings(publicClient),
      ]);

      plans.sort((a, b) => a.price - b.price);
      res.json({ plans, settings });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao carregar planos públicos.',
      });
    }
  });

  // ─── Auth Profile Sync & Safe Initial Admin Bootstrapping ────────────────────
  app.post('/api/auth/sync-profile', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    try {
      const existing = await fsClient.getDoc<UserProfile>('users', authUser.uid);
      const isInitialAdmin = isConfiguredAdminEmail(authUser.email, authUser.emailVerified);

      if (!existing) {
        const rawName =
          typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2
            ? req.body.fullName.trim()
            : authUser.name || authUser.email.split('@')[0] || 'Cliente Orion';

        const fullName = rawName.slice(0, VALIDATION_LIMITS.fullNameMax);
        const role = isInitialAdmin ? 'ADMIN' : 'CLIENT';

        const writes: Parameters<FirestoreRestClient['commitWrites']>[0] = [
          {
            collection: 'users',
            docId: authUser.uid,
            mode: 'create',
            data: {
              uid: authUser.uid,
              fullName,
              email: authUser.email.slice(0, VALIDATION_LIMITS.emailMax),
              role,
              status: 'ACTIVE',
              createdAt: SERVER_TIMESTAMP,
            },
          },
          {
            collection: 'access_logs',
            docId: makeId('log'),
            mode: 'create',
            data: {
              id: makeId('log'),
              userId: authUser.uid,
              action: role === 'ADMIN' ? 'ADMIN_INITIALIZED' : 'USER_REGISTERED',
              timestamp: SERVER_TIMESTAMP,
              metadata: {
                email: authUser.email,
                role,
              },
            },
          },
        ];

        // Ensure log.id matches docId
        const logId = makeId('log');
        writes[1].docId = logId;
        writes[1].data.id = logId;

        await fsClient.commitWrites(writes);

        if (role === 'ADMIN') {
          const existingSettings = await fsClient.getDoc<PlatformSettings>('settings', 'platform');
          if (!existingSettings) {
            await fsClient.commitWrites([
              {
                collection: 'settings',
                docId: 'platform',
                mode: 'create',
                data: { ...DEFAULT_SETTINGS },
              },
            ]);
          }
        }

        const created = await fsClient.getDoc<UserProfile>('users', authUser.uid);
        return res.json({ profile: created });
      }

      // If bootstrapped admin email signed in with verified email and was CLIENT, elevate safely
      if (isInitialAdmin && existing.role !== 'ADMIN') {
        await fsClient.commitWrites([
          {
            collection: 'users',
            docId: authUser.uid,
            mode: 'update',
            data: {
              ...existing,
              createdAt: new Date(existing.createdAt),
              role: 'ADMIN',
              status: 'ACTIVE',
            },
          },
        ]);
        const updated = await fsClient.getDoc<UserProfile>('users', authUser.uid);
        return res.json({ profile: updated });
      }

      res.json({ profile: existing });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao sincronizar perfil.',
      });
    }
  });

  // ─── Update Own Profile Name ─────────────────────────────────────────────────
  app.patch('/api/client/profile', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    if (
      fullName.length < VALIDATION_LIMITS.fullNameMin ||
      fullName.length > VALIDATION_LIMITS.fullNameMax
    ) {
      return res.status(400).json({
        error: `O nome completo deve ter entre ${VALIDATION_LIMITS.fullNameMin} e ${VALIDATION_LIMITS.fullNameMax} caracteres.`,
      });
    }

    try {
      const existing = await fsClient.getDoc<UserProfile>('users', authUser.uid);
      if (!existing) {
        return res.status(404).json({ error: 'Perfil não encontrado.' });
      }
      await fsClient.commitWrites([
        {
          collection: 'users',
          docId: authUser.uid,
          mode: 'update',
          data: {
            ...existing,
            createdAt: new Date(existing.createdAt),
            fullName,
          },
        },
      ]);
      const updated = await fsClient.getDoc<UserProfile>('users', authUser.uid);
      res.json({ profile: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao atualizar perfil.',
      });
    }
  });

  // ─── Client Dashboard & Central Subscription Verification ────────────────────
  app.get('/api/client/dashboard', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    try {
      const profile = await fsClient.getDoc<UserProfile>('users', authUser.uid);
      if (!profile) {
        return res.status(404).json({ error: 'Perfil de utilizador não inicializado.' });
      }

      const [subscriptions, payments, plans, settings, logs] = await Promise.all([
        fsClient.queryCollection<Subscription>('subscriptions', {
          where: [{ field: 'userId', op: 'EQUAL', value: authUser.uid }],
          limit: 50,
        }),
        fsClient.queryCollection<Payment>('payments', {
          where: [{ field: 'userId', op: 'EQUAL', value: authUser.uid }],
          limit: 100,
        }),
        fsClient.queryCollection<Plan>('plans', {
          where: [{ field: 'active', op: 'EQUAL', value: true }],
          limit: 50,
        }),
        getPlatformSettings(fsClient),
        fsClient.queryCollection<AccessLog>('access_logs', {
          where: [{ field: 'userId', op: 'EQUAL', value: authUser.uid }],
          limit: 30,
        }),
      ]);

      const plansById = new Map<string, Plan>();
      for (const p of plans) plansById.set(p.id, p);

      // Resolve any referenced inactive/legacy plan on user's subscription
      for (const sub of subscriptions) {
        if (!plansById.has(sub.planId)) {
          try {
            const p = await fsClient.getDoc<Plan>('plans', sub.planId);
            if (p) plansById.set(p.id, p);
          } catch {
            // Plan may have been deactivated and inaccessible to non-admin; ignore safely
          }
        }
      }

      const verification = evaluateSubscriptionAccess({
        user: profile,
        subscriptions,
        plansById,
        settings,
      });

      payments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      plans.sort((a, b) => a.price - b.price);
      logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      const payload: ClientDashboardPayload = {
        profile,
        verification,
        payments,
        plans,
        settings,
        recentLogs: logs.slice(0, 15),
      };

      res.json(payload);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao carregar painel do cliente.',
      });
    }
  });

  // ─── Central Subscription Verification Endpoint ──────────────────────────────
  app.get('/api/subscriptions/verify', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    try {
      const profile = await fsClient.getDoc<UserProfile>('users', authUser.uid);
      if (!profile) {
        return res.status(404).json({ error: 'Perfil não encontrado.' });
      }

      const [subscriptions, plans, settings] = await Promise.all([
        fsClient.queryCollection<Subscription>('subscriptions', {
          where: [{ field: 'userId', op: 'EQUAL', value: authUser.uid }],
          limit: 50,
        }),
        fsClient.queryCollection<Plan>('plans', {
          where: [{ field: 'active', op: 'EQUAL', value: true }],
          limit: 50,
        }),
        getPlatformSettings(fsClient),
      ]);

      const plansById = new Map<string, Plan>(plans.map((p) => [p.id, p]));
      const verification = evaluateSubscriptionAccess({
        user: profile,
        subscriptions,
        plansById,
        settings,
      });

      res.json(verification);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao verificar assinatura.',
      });
    }
  });

  // ─── Protected Orion Trader Bot Access Gate ──────────────────────────────────
  app.post('/api/client/robot-access', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    try {
      const profile = await fsClient.getDoc<UserProfile>('users', authUser.uid);
      if (!profile) {
        return res.status(404).json({ error: 'Perfil não encontrado.' });
      }

      const [subscriptions, plans, settings] = await Promise.all([
        fsClient.queryCollection<Subscription>('subscriptions', {
          where: [{ field: 'userId', op: 'EQUAL', value: authUser.uid }],
          limit: 50,
        }),
        fsClient.queryCollection<Plan>('plans', {
          where: [{ field: 'active', op: 'EQUAL', value: true }],
          limit: 50,
        }),
        getPlatformSettings(fsClient),
      ]);

      const plansById = new Map<string, Plan>(plans.map((p) => [p.id, p]));
      const verification = evaluateSubscriptionAccess({
        user: profile,
        subscriptions,
        plansById,
        settings,
      });

      if (!verification.accessGranted || !verification.botUrl) {
        return res.status(403).json({
          authorized: false,
          reason: verification.reason,
          error:
            verification.reason === 'SUSPENDED_USER' || verification.reason === 'SUSPENDED_SUBSCRIPTION'
              ? 'O acesso da sua conta na plataforma ORION ACCESS encontra-se suspenso.'
              : verification.reason === 'MAINTENANCE'
              ? 'A plataforma está temporariamente em manutenção.'
              : 'Assinatura inativa ou expirada. Ative ou renove um plano para aceder ao Orion Trader Bot.',
        });
      }

      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'ROBOT_ACCESS_OPENED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              planId: verification.subscription?.planId || '',
              subscriptionId: verification.subscription?.id || '',
            },
          },
        },
      ]);

      res.json({
        authorized: true,
        url: verification.botUrl,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao validar acesso ao Orion Trader Bot.',
      });
    }
  });

  // ─── Client Creates Pending Payment ──────────────────────────────────────────
  app.post('/api/client/payments', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    const planId = typeof req.body?.planId === 'string' ? req.body.planId.trim() : '';
    const transactionReference =
      typeof req.body?.transactionReference === 'string'
        ? req.body.transactionReference.trim().slice(0, VALIDATION_LIMITS.txRefMax)
        : '';

    if (!isValidDocId(planId)) {
      return res.status(400).json({ error: 'Plano selecionado inválido.' });
    }

    try {
      const [profile, plan, settings] = await Promise.all([
        fsClient.getDoc<UserProfile>('users', authUser.uid),
        fsClient.getDoc<Plan>('plans', planId),
        getPlatformSettings(fsClient),
      ]);

      if (!profile) {
        return res.status(404).json({ error: 'Perfil não encontrado.' });
      }
      if (profile.status === 'SUSPENDED') {
        return res.status(403).json({
          error: 'A sua conta está suspensa na plataforma e não pode iniciar novos pagamentos.',
        });
      }
      if (!plan || !plan.active) {
        return res.status(404).json({ error: 'O plano selecionado não está disponível.' });
      }

      const paymentId = makeId('pay');
      const logId = makeId('log');
      const gateway = getActivePaymentGateway();
      const checkout = await gateway.createCheckout({
        paymentId,
        userId: authUser.uid,
        plan,
        settings,
      });

      await fsClient.commitWrites([
        {
          collection: 'payments',
          docId: paymentId,
          mode: 'create',
          data: {
            id: paymentId,
            userId: authUser.uid,
            planId: plan.id,
            amount: plan.price,
            currency: plan.currency,
            status: 'PENDING',
            transactionReference,
            proofUrl: '',
            createdAt: SERVER_TIMESTAMP,
            reviewedAt: null,
            reviewedBy: null,
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'PAYMENT_CREATED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              paymentId,
              planId: plan.id,
              amount: plan.price,
              currency: plan.currency,
            },
          },
        },
      ]);

      const payment = await fsClient.getDoc<Payment>('payments', paymentId);
      res.status(201).json({ payment, checkout });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao criar pedido de pagamento.',
      });
    }
  });

  // ─── Client Submits Proof & Reference for Pending Payment ────────────────────
  app.post('/api/client/payments/:id/proof', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    const paymentId = req.params.id;
    if (!isValidDocId(paymentId)) {
      return res.status(400).json({ error: 'ID de pagamento inválido.' });
    }

    const transactionReference =
      typeof req.body?.transactionReference === 'string'
        ? req.body.transactionReference.trim().slice(0, VALIDATION_LIMITS.txRefMax)
        : '';

    try {
      const payment = await fsClient.getDoc<Payment>('payments', paymentId);
      if (!payment || payment.userId !== authUser.uid) {
        return res.status(404).json({ error: 'Pagamento não encontrado.' });
      }
      if (payment.status !== 'PENDING') {
        return res.status(400).json({
          error: 'Apenas pagamentos pendentes podem receber comprovativo.',
        });
      }

      let proofUrl = payment.proofUrl || '';
      if (req.body?.fileBase64 && req.body?.mimeType) {
        const stored = saveValidatedProofBase64(
          paymentId,
          authUser.uid,
          String(req.body.mimeType),
          String(req.body.fileBase64)
        );
        proofUrl = stored.proofUrl;
      } else if (typeof req.body?.proofUrl === 'string' && req.body.proofUrl.trim()) {
        const rawUrl = req.body.proofUrl.trim();
        if (!/^https:\/\/.{4,490}$/.test(rawUrl)) {
          return res.status(400).json({
            error: 'O link externo do comprovativo deve começar por https://.',
          });
        }
        proofUrl = rawUrl;
      }

      if (!transactionReference && !proofUrl) {
        return res.status(400).json({
          error: 'Indique a referência da transação ou anexe um ficheiro de comprovativo.',
        });
      }

      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'payments',
          docId: paymentId,
          mode: 'update',
          data: {
            ...payment,
            createdAt: new Date(payment.createdAt),
            reviewedAt: payment.reviewedAt ? new Date(payment.reviewedAt) : null,
            transactionReference: transactionReference || payment.transactionReference,
            proofUrl,
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'PROOF_SUBMITTED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              paymentId,
              hasProofFile: Boolean(proofUrl),
            },
          },
        },
      ]);

      const updated = await fsClient.getDoc<Payment>('payments', paymentId);
      res.json({ payment: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Erro ao submeter comprovativo.',
      });
    }
  });

  // ─── Client Cancels Pending Payment ──────────────────────────────────────────
  app.post('/api/client/payments/:id/cancel', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    const paymentId = req.params.id;
    if (!isValidDocId(paymentId)) {
      return res.status(400).json({ error: 'ID de pagamento inválido.' });
    }

    try {
      const payment = await fsClient.getDoc<Payment>('payments', paymentId);
      if (!payment || payment.userId !== authUser.uid) {
        return res.status(404).json({ error: 'Pagamento não encontrado.' });
      }
      if (payment.status !== 'PENDING') {
        return res.status(400).json({ error: 'Apenas pagamentos pendentes podem ser cancelados.' });
      }

      await fsClient.commitWrites([
        {
          collection: 'payments',
          docId: paymentId,
          mode: 'update',
          data: {
            ...payment,
            createdAt: new Date(payment.createdAt),
            reviewedAt: payment.reviewedAt ? new Date(payment.reviewedAt) : null,
            status: 'CANCELLED',
          },
        },
      ]);

      const updated = await fsClient.getDoc<Payment>('payments', paymentId);
      res.json({ payment: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao cancelar pagamento.',
      });
    }
  });

  // ─── Protected Proof File Serving (Owner or Admin Only) ───────────────────────
  app.get('/api/proofs/:proofId', async (req, res) => {
    const ctx = await requireAuthenticated(req, res);
    if (!ctx) return;
    const { authUser, fsClient } = ctx;

    const loaded = loadProofForAuthorizedRead(req.params.proofId);
    if (!loaded) {
      return res.status(404).json({ error: 'Comprovativo não encontrado.' });
    }

    const isEnvAdmin = isConfiguredAdminEmail(authUser.email, authUser.emailVerified);
    let isAuthorized = loaded.userId === authUser.uid || isEnvAdmin;
    if (!isAuthorized) {
      const profile = await fsClient.getDoc<UserProfile>('users', authUser.uid);
      isAuthorized = profile?.role === 'ADMIN' && profile?.status === 'ACTIVE';
    }

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Sem permissão para visualizar este comprovativo.' });
    }

    res.setHeader('Content-Type', loaded.mimeType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(loaded.filePath);
  });

  // ─── Admin Overview & Full Management Data ───────────────────────────────────
  app.get('/api/admin/overview', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { fsClient } = adminCtx;

    try {
      const [users, plans, subscriptions, payments, accessLogs, settings] = await Promise.all([
        fsClient.queryCollection<UserProfile>('users', { limit: 300 }),
        fsClient.queryCollection<Plan>('plans', { limit: 100 }),
        fsClient.queryCollection<Subscription>('subscriptions', { limit: 300 }),
        fsClient.queryCollection<Payment>('payments', { limit: 300 }),
        fsClient.queryCollection<AccessLog>('access_logs', { limit: 200 }),
        getPlatformSettings(fsClient),
      ]);

      const nowMs = Date.now();
      const confirmedRevenue: Record<string, number> = {};
      for (const p of payments) {
        if (p.status === 'APPROVED') {
          confirmedRevenue[p.currency] = (confirmedRevenue[p.currency] || 0) + p.amount;
        }
      }

      const clientUsers = users.filter((u) => u.role === 'CLIENT');
      const activeClients = clientUsers.filter((u) => u.status === 'ACTIVE').length;

      let activeSubscriptions = 0;
      let expiredSubscriptions = 0;
      const normalizedSubscriptions = subscriptions.map((sub) => {
        const expMs = new Date(sub.expirationDate).getTime();
        if (sub.status === 'ACTIVE' && expMs > nowMs) {
          activeSubscriptions += 1;
          return sub;
        }
        if (sub.status === 'EXPIRED' || (sub.status === 'ACTIVE' && expMs <= nowMs)) {
          expiredSubscriptions += 1;
          return { ...sub, status: 'EXPIRED' as SubscriptionStatus };
        }
        return sub;
      });

      const pendingPayments = payments.filter((p) => p.status === 'PENDING').length;

      users.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      plans.sort((a, b) => a.price - b.price);
      payments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      normalizedSubscriptions.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      accessLogs.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      const payload: AdminOverviewPayload = {
        metrics: {
          totalClients: clientUsers.length,
          activeClients,
          activeSubscriptions,
          expiredSubscriptions,
          pendingPayments,
          confirmedRevenue,
        },
        users,
        plans,
        subscriptions: normalizedSubscriptions,
        payments,
        accessLogs,
        settings,
      };

      res.json(payload);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao carregar visão geral administrativa.',
      });
    }
  });

  // ─── Admin Approves Payment & Activates/Renews Subscription on Server ────────
  app.post('/api/admin/payments/:id/approve', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    const paymentId = req.params.id;
    if (!isValidDocId(paymentId)) {
      return res.status(400).json({ error: 'ID de pagamento inválido.' });
    }

    try {
      const payment = await fsClient.getDoc<Payment>('payments', paymentId);
      if (!payment) {
        return res.status(404).json({ error: 'Pagamento não encontrado.' });
      }
      if (payment.status !== 'PENDING') {
        return res.status(400).json({ error: 'Apenas pagamentos pendentes podem ser aprovados.' });
      }

      const [plan, existingSubs] = await Promise.all([
        fsClient.getDoc<Plan>('plans', payment.planId),
        fsClient.queryCollection<Subscription>('subscriptions', {
          where: [{ field: 'userId', op: 'EQUAL', value: payment.userId }],
          limit: 50,
        }),
      ]);

      if (!plan) {
        return res.status(404).json({ error: 'Plano associado ao pagamento não foi encontrado.' });
      }

      const now = new Date();
      const activeSub =
        existingSubs.find(
          (s) => s.status === 'ACTIVE' && new Date(s.expirationDate).getTime() > now.getTime()
        ) || null;

      const { startDate, expirationDate } = computeServerSubscriptionDates({
        existingActiveSubscription: activeSub,
        durationDays: plan.durationDays,
        now,
      });

      const newSubId = makeId('sub');
      const logId = makeId('log');

      const writes: Parameters<FirestoreRestClient['commitWrites']>[0] = [
        {
          collection: 'payments',
          docId: payment.id,
          mode: 'update',
          data: {
            ...payment,
            createdAt: new Date(payment.createdAt),
            status: 'APPROVED',
            reviewedAt: SERVER_TIMESTAMP,
            reviewedBy: authUser.uid,
          },
        },
        {
          collection: 'subscriptions',
          docId: newSubId,
          mode: 'create',
          data: {
            id: newSubId,
            userId: payment.userId,
            planId: plan.id,
            status: 'ACTIVE',
            startDate,
            expirationDate,
            createdAt: SERVER_TIMESTAMP,
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'PAYMENT_APPROVED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              paymentId: payment.id,
              targetUserId: payment.userId,
              planId: plan.id,
              subscriptionId: newSubId,
              amount: payment.amount,
              currency: payment.currency,
            },
          },
        },
      ];

      // Mark previous active subscriptions as EXPIRED when issuing renewed/new active subscription
      for (const oldSub of existingSubs) {
        if (oldSub.status === 'ACTIVE') {
          writes.push({
            collection: 'subscriptions',
            docId: oldSub.id,
            mode: 'update',
            data: {
              ...oldSub,
              startDate: new Date(oldSub.startDate),
              expirationDate: new Date(oldSub.expirationDate),
              createdAt: new Date(oldSub.createdAt),
              status: 'EXPIRED',
            },
          });
        }
      }

      await fsClient.commitWrites(writes);

      const [updatedPayment, createdSub] = await Promise.all([
        fsClient.getDoc<Payment>('payments', payment.id),
        fsClient.getDoc<Subscription>('subscriptions', newSubId),
      ]);

      res.json({ payment: updatedPayment, subscription: createdSub });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao aprovar pagamento.',
      });
    }
  });

  // ─── Admin Rejects Payment with Mandatory Reason ─────────────────────────────
  app.post('/api/admin/payments/:id/reject', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    const paymentId = req.params.id;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

    if (!isValidDocId(paymentId)) {
      return res.status(400).json({ error: 'ID de pagamento inválido.' });
    }
    if (reason.length < 3 || reason.length > VALIDATION_LIMITS.rejectionReasonMax) {
      return res.status(400).json({
        error: 'Indique um motivo de rejeição claro (entre 3 e 400 caracteres).',
      });
    }

    try {
      const payment = await fsClient.getDoc<Payment>('payments', paymentId);
      if (!payment) {
        return res.status(404).json({ error: 'Pagamento não encontrado.' });
      }
      if (payment.status !== 'PENDING') {
        return res.status(400).json({ error: 'Apenas pagamentos pendentes podem ser rejeitados.' });
      }

      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'payments',
          docId: payment.id,
          mode: 'update',
          data: {
            ...payment,
            createdAt: new Date(payment.createdAt),
            status: 'REJECTED',
            rejectionReason: reason,
            reviewedAt: SERVER_TIMESTAMP,
            reviewedBy: authUser.uid,
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'PAYMENT_REJECTED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              paymentId: payment.id,
              targetUserId: payment.userId,
              reason,
            },
          },
        },
      ]);

      const updated = await fsClient.getDoc<Payment>('payments', payment.id);
      res.json({ payment: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao rejeitar pagamento.',
      });
    }
  });

  // ─── Admin Plans Management ──────────────────────────────────────────────────
  app.post('/api/admin/plans', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const price = Number(req.body?.price);
    const currency = typeof req.body?.currency === 'string' ? req.body.currency.trim().toUpperCase() : '';
    const durationDays = Number(req.body?.durationDays);
    const active = Boolean(req.body?.active ?? true);
    const benefitsRaw: unknown[] = Array.isArray(req.body?.benefits) ? req.body.benefits : [];
    const benefits = benefitsRaw
      .map((b) => String(b).trim())
      .filter((b) => b.length > 0 && b.length <= VALIDATION_LIMITS.benefitMaxLength)
      .slice(0, VALIDATION_LIMITS.benefitsMaxCount);

    if (name.length < 2 || name.length > VALIDATION_LIMITS.planNameMax) {
      return res.status(400).json({ error: 'Nome do plano inválido.' });
    }
    if (description.length < 2 || description.length > VALIDATION_LIMITS.planDescMax) {
      return res.status(400).json({ error: 'Descrição do plano inválida.' });
    }
    if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
      return res.status(400).json({ error: 'Preço deve ser superior a zero.' });
    }
    if (currency.length < 3 || currency.length > 10) {
      return res.status(400).json({ error: 'Código da moeda inválido (ex: EUR, USD).' });
    }
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650) {
      return res.status(400).json({ error: 'Duração em dias deve ser um inteiro entre 1 e 3650.' });
    }
    if (benefits.length === 0) {
      return res.status(400).json({ error: 'Adicione pelo menos um benefício ao plano.' });
    }

    try {
      const planId = makeId('plan');
      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'plans',
          docId: planId,
          mode: 'create',
          data: {
            id: planId,
            name,
            description,
            price,
            currency,
            durationDays,
            active,
            benefits,
            createdAt: SERVER_TIMESTAMP,
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'PLAN_CREATED',
            timestamp: SERVER_TIMESTAMP,
            metadata: { planId, name, price, currency, durationDays },
          },
        },
      ]);

      const plan = await fsClient.getDoc<Plan>('plans', planId);
      res.status(201).json({ plan });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao criar plano.',
      });
    }
  });

  app.patch('/api/admin/plans/:id', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    const planId = req.params.id;
    if (!isValidDocId(planId)) {
      return res.status(400).json({ error: 'ID de plano inválido.' });
    }

    try {
      const existing = await fsClient.getDoc<Plan>('plans', planId);
      if (!existing) {
        return res.status(404).json({ error: 'Plano não encontrado.' });
      }

      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim() : existing.description;
      const price = req.body?.price !== undefined ? Number(req.body.price) : existing.price;
      const currency =
        typeof req.body?.currency === 'string'
          ? req.body.currency.trim().toUpperCase()
          : existing.currency;
      const durationDays =
        req.body?.durationDays !== undefined ? Number(req.body.durationDays) : existing.durationDays;
      const active = req.body?.active !== undefined ? Boolean(req.body.active) : existing.active;
      const benefits = Array.isArray(req.body?.benefits)
        ? (req.body.benefits as unknown[])
            .map((b) => String(b).trim())
            .filter((b) => b.length > 0 && b.length <= VALIDATION_LIMITS.benefitMaxLength)
            .slice(0, VALIDATION_LIMITS.benefitsMaxCount)
        : existing.benefits;

      if (name.length < 2 || description.length < 2 || !Number.isFinite(price) || price <= 0) {
        return res.status(400).json({ error: 'Dados inválidos para atualizar o plano.' });
      }
      if (!Number.isInteger(durationDays) || durationDays < 1 || benefits.length === 0) {
        return res.status(400).json({ error: 'Duração e benefícios são obrigatórios.' });
      }

      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'plans',
          docId: planId,
          mode: 'update',
          data: {
            ...existing,
            name,
            description,
            price,
            currency,
            durationDays,
            active,
            benefits,
            createdAt: new Date(existing.createdAt),
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'PLAN_UPDATED',
            timestamp: SERVER_TIMESTAMP,
            metadata: { planId, name, price, currency, active },
          },
        },
      ]);

      const updated = await fsClient.getDoc<Plan>('plans', planId);
      res.json({ plan: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao atualizar plano.',
      });
    }
  });

  // Explicit Admin Action: Create Editable Starter Plan Templates
  app.post('/api/admin/plans/seed-defaults', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    try {
      const existing = await fsClient.queryCollection<Plan>('plans', { limit: 10 });
      if (existing.length > 0) {
        return res.status(400).json({ error: 'Já existem planos configurados na plataforma.' });
      }

      const settings = await getPlatformSettings(fsClient);
      const currency = settings.currency || 'EUR';

      const templates = [
        {
          id: 'plan_mensal_base',
          name: 'Acesso Mensal',
          description: 'Assinatura flexível de 30 dias com acesso completo ao painel Orion Access.',
          price: 49,
          currency,
          durationDays: 30,
          active: true,
          benefits: [
            'Acesso direto ao ambiente Orion Trader Bot',
            'Gestão centralizada da conta no painel',
            'Histórico completo de pagamentos e comprovativos',
            'Suporte técnico por email',
          ],
        },
        {
          id: 'plan_trimestral',
          name: 'Acesso Trimestral',
          description: 'Cobertura contínua de 90 dias com menor frequência de renovação.',
          price: 129,
          currency,
          durationDays: 90,
          active: true,
          benefits: [
            '90 dias de acesso contínuo ao Orion Trader Bot',
            'Prioridade na validação de comprovativos',
            'Renovação antecipada com extensão de validade',
            'Suporte dedicado Orion Access',
          ],
        },
        {
          id: 'plan_anual',
          name: 'Acesso Anual',
          description: 'Licença anual de 365 dias para utilizadores regulares.',
          price: 449,
          currency,
          durationDays: 365,
          active: true,
          benefits: [
            '365 dias de acesso ininterrupto à plataforma',
            'Validação prioritária de pagamentos',
            'Acompanhamento completo de ciclo anual',
            'Suporte prioritário por email',
          ],
        },
      ];

      const logId = makeId('log');
      const writes: Parameters<FirestoreRestClient['commitWrites']>[0] = templates.map((t) => ({
        collection: 'plans',
        docId: t.id,
        mode: 'create',
        data: {
          ...t,
          createdAt: SERVER_TIMESTAMP,
        },
      }));

      writes.push({
        collection: 'access_logs',
        docId: logId,
        mode: 'create',
        data: {
          id: logId,
          userId: authUser.uid,
          action: 'STARTER_PLANS_CREATED',
          timestamp: SERVER_TIMESTAMP,
          metadata: { count: templates.length },
        },
      });

      await fsClient.commitWrites(writes);
      const plans = await fsClient.queryCollection<Plan>('plans', { limit: 50 });
      res.status(201).json({ plans });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao criar modelos de planos.',
      });
    }
  });

  // ─── Admin Suspends or Reactivates Client Platform Access ────────────────────
  app.patch('/api/admin/users/:uid/status', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    const targetUid = req.params.uid;
    const newStatus = req.body?.status as UserStatus;

    if (!isValidDocId(targetUid)) {
      return res.status(400).json({ error: 'ID de utilizador inválido.' });
    }
    if (newStatus !== 'ACTIVE' && newStatus !== 'SUSPENDED') {
      return res.status(400).json({ error: 'Estado de utilizador inválido.' });
    }
    if (targetUid === authUser.uid && newStatus === 'SUSPENDED') {
      return res.status(400).json({ error: 'Não pode suspender a sua própria conta administrativa.' });
    }

    try {
      const targetUser = await fsClient.getDoc<UserProfile>('users', targetUid);
      if (!targetUser) {
        return res.status(404).json({ error: 'Utilizador não encontrado.' });
      }

      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'users',
          docId: targetUid,
          mode: 'update',
          data: {
            ...targetUser,
            status: newStatus,
            createdAt: new Date(targetUser.createdAt),
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: newStatus === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              targetUserId: targetUid,
              targetEmail: targetUser.email,
            },
          },
        },
      ]);

      const updated = await fsClient.getDoc<UserProfile>('users', targetUid);
      res.json({ user: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao atualizar estado do utilizador.',
      });
    }
  });

  // ─── Admin Updates Subscription Status ───────────────────────────────────────
  app.patch('/api/admin/subscriptions/:id/status', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    const subId = req.params.id;
    const status = req.body?.status as SubscriptionStatus;

    if (!isValidDocId(subId)) {
      return res.status(400).json({ error: 'ID de assinatura inválido.' });
    }
    if (!['ACTIVE', 'EXPIRED', 'CANCELLED', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ error: 'Estado de assinatura inválido.' });
    }

    try {
      const existing = await fsClient.getDoc<Subscription>('subscriptions', subId);
      if (!existing) {
        return res.status(404).json({ error: 'Assinatura não encontrada.' });
      }

      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'subscriptions',
          docId: subId,
          mode: 'update',
          data: {
            ...existing,
            startDate: new Date(existing.startDate),
            expirationDate: new Date(existing.expirationDate),
            createdAt: new Date(existing.createdAt),
            status,
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'SUBSCRIPTION_STATUS_UPDATED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              subscriptionId: subId,
              targetUserId: existing.userId,
              status,
            },
          },
        },
      ]);

      const updated = await fsClient.getDoc<Subscription>('subscriptions', subId);
      res.json({ subscription: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao atualizar assinatura.',
      });
    }
  });

  // ─── Admin Platform Settings ─────────────────────────────────────────────────
  app.patch('/api/admin/settings', async (req, res) => {
    const adminCtx = await requireAdmin(req, res);
    if (!adminCtx) return;
    const { authUser, fsClient } = adminCtx;

    const current = await getPlatformSettings(fsClient);
    const platformName =
      typeof req.body?.platformName === 'string'
        ? req.body.platformName.trim()
        : current.platformName;
    const supportEmail =
      typeof req.body?.supportEmail === 'string'
        ? req.body.supportEmail.trim()
        : current.supportEmail;
    const paymentInstructions =
      typeof req.body?.paymentInstructions === 'string'
        ? req.body.paymentInstructions.trim()
        : current.paymentInstructions;
    const currency =
      typeof req.body?.currency === 'string'
        ? req.body.currency.trim().toUpperCase()
        : current.currency;
    const maintenanceMode =
      req.body?.maintenanceMode !== undefined
        ? Boolean(req.body.maintenanceMode)
        : current.maintenanceMode;

    if (
      platformName.length < 2 ||
      platformName.length > 80 ||
      supportEmail.length < 5 ||
      paymentInstructions.length < 5 ||
      paymentInstructions.length > VALIDATION_LIMITS.instructionsMax ||
      currency.length < 3
    ) {
      return res.status(400).json({ error: 'Verifique os campos de configuração da plataforma.' });
    }

    try {
      const logId = makeId('log');
      await fsClient.commitWrites([
        {
          collection: 'settings',
          docId: 'platform',
          mode: 'upsert',
          data: {
            platformName,
            supportEmail,
            paymentInstructions,
            currency,
            maintenanceMode,
          },
        },
        {
          collection: 'access_logs',
          docId: logId,
          mode: 'create',
          data: {
            id: logId,
            userId: authUser.uid,
            action: 'SETTINGS_UPDATED',
            timestamp: SERVER_TIMESTAMP,
            metadata: {
              platformName,
              currency,
              maintenanceMode,
            },
          },
        },
      ]);

      const settings = await getPlatformSettings(fsClient);
      res.json({ settings });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao guardar configurações.',
      });
    }
  });

  // ─── Payment Gateway Webhook Receiver (Prepared for External API) ────────────
  app.post('/api/webhooks/payment-gateway', (req, res) => {
    const adapter = new ExternalApiGatewayAdapter();
    const signature = req.header('x-orion-signature');
    const rawBody = JSON.stringify(req.body || {});
    if (!process.env.PAYMENT_WEBHOOK_SECRET) {
      return res.status(501).json({
        error: 'Webhook de gateway externo preparado, mas PAYMENT_WEBHOOK_SECRET não está configurado.',
      });
    }
    if (!adapter.verifyWebhookSignature(rawBody, signature)) {
      return res.status(401).json({ error: 'Assinatura de webhook inválida.' });
    }
    const event = adapter.parseWebhookEvent(req.body);
    if (!event) {
      return res.status(400).json({ error: 'Payload de evento inválido.' });
    }
    res.json({ received: true, gatewayEventId: event.gatewayEventId });
  });

  // ─── Vite Dev Middleware or Static Production Build ──────────────────────────
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ORION ACCESS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ORION ACCESS server:', err);
  process.exit(1);
});
