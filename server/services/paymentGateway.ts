import crypto from 'crypto';
import type { Plan, PlatformSettings } from '../../src/types/domain.js';

export interface CheckoutSessionRequest {
  paymentId: string;
  userId: string;
  plan: Plan;
  settings: PlatformSettings;
}

export interface CheckoutSessionResponse {
  gatewayId: string;
  mode: 'MANUAL_REVIEW' | 'EXTERNAL_GATEWAY';
  instructions: string;
  checkoutUrl?: string;
}

export interface GatewayWebhookEvent {
  gatewayEventId: string;
  paymentId: string;
  outcome: 'APPROVED' | 'REJECTED' | 'CANCELLED';
  transactionReference: string;
}

export interface PaymentGatewayProvider {
  readonly id: string;
  readonly mode: 'MANUAL_REVIEW' | 'EXTERNAL_GATEWAY';
  createCheckout(req: CheckoutSessionRequest): Promise<CheckoutSessionResponse>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean;
  parseWebhookEvent(payload: unknown): GatewayWebhookEvent | null;
}

/**
 * Default v1 Payment Gateway: Manual Bank Transfer / Reference with Admin Confirmation.
 */
export class ManualTransferGateway implements PaymentGatewayProvider {
  readonly id = 'manual_admin_confirmation';
  readonly mode = 'MANUAL_REVIEW' as const;

  async createCheckout(req: CheckoutSessionRequest): Promise<CheckoutSessionResponse> {
    return {
      gatewayId: this.id,
      mode: this.mode,
      instructions: req.settings.paymentInstructions,
    };
  }

  verifyWebhookSignature(): boolean {
    return false;
  }

  parseWebhookEvent(): GatewayWebhookEvent | null {
    return null;
  }
}

/**
 * Future-ready API Gateway adapter for automated payment providers (Stripe / Multicaixa / PIX).
 */
export class ExternalApiGatewayAdapter implements PaymentGatewayProvider {
  readonly id = 'external_api_gateway';
  readonly mode = 'EXTERNAL_GATEWAY' as const;

  async createCheckout(req: CheckoutSessionRequest): Promise<CheckoutSessionResponse> {
    throw new Error(
      `Gateway externo não configurado para o plano ${req.plan.name}. Utilize a confirmação manual.`
    );
  }

  verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret || !signatureHeader) return false;
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  parseWebhookEvent(payload: unknown): GatewayWebhookEvent | null {
    if (!payload || typeof payload !== 'object') return null;
    const obj = payload as Record<string, unknown>;
    if (
      typeof obj.paymentId === 'string' &&
      typeof obj.gatewayEventId === 'string' &&
      (obj.outcome === 'APPROVED' || obj.outcome === 'REJECTED' || obj.outcome === 'CANCELLED')
    ) {
      return {
        gatewayEventId: obj.gatewayEventId,
        paymentId: obj.paymentId,
        outcome: obj.outcome,
        transactionReference: typeof obj.transactionReference === 'string' ? obj.transactionReference : '',
      };
    }
    return null;
  }
}

export function getActivePaymentGateway(): PaymentGatewayProvider {
  return new ManualTransferGateway();
}
