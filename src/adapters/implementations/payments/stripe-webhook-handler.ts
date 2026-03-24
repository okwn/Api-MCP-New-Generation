import Stripe from 'stripe';
import { IncomingHttpHeaders } from 'http';

export interface StripeWebhookHandlerConfig {
  apiKey: string;
  webhookSecret: string;
  apiVersion?: string;
}

export type StripeEventHandler = (event: Stripe.Event) => Promise<void>;

export interface HandlerRegistry {
  'payment_intent.succeeded'?: StripeEventHandler;
  'payment_intent.payment_failed'?: StripeEventHandler;
  'payment_intent.processing'?: StripeEventHandler;
  'payment_intent.canceled'?: StripeEventHandler;
  'customer.created'?: StripeEventHandler;
  'customer.updated'?: StripeEventHandler;
  'customer.deleted'?: StripeEventHandler;
  'customer.subscription.created'?: StripeEventHandler;
  'customer.subscription.updated'?: StripeEventHandler;
  'customer.subscription.deleted'?: StripeEventHandler;
  'customer.subscription.trial_will_end'?: StripeEventHandler;
  'invoice.created'?: StripeEventHandler;
  'invoice.payment_failed'?: StripeEventHandler;
  'invoice.finalized'?: StripeEventHandler;
  'invoice.marked_uncollectible'?: StripeEventHandler;
  'invoice.payment_action_required'?: StripeEventHandler;
  'checkout.session.completed'?: StripeEventHandler;
  'checkout.session.expired'?: StripeEventHandler;
  'account.updated'?: StripeEventHandler;
  'account.external_account.created'?: StripeEventHandler;
  'account.external_account.deleted'?: StripeEventHandler;
  'balance.available'?: StripeEventHandler;
  'payout.created'?: StripeEventHandler;
  'payout.failed'?: StripeEventHandler;
  'payout.paid'?: StripeEventHandler;
  'product.created'?: StripeEventHandler;
  'product.updated'?: StripeEventHandler;
  'product.deleted'?: StripeEventHandler;
  'price.created'?: StripeEventHandler;
  'price.updated'?: StripeEventHandler;
  'price.deleted'?: StripeEventHandler;
  'payment_method.attached'?: StripeEventHandler;
  'payment_method.detached'?: StripeEventHandler;
  'payment_method.updated'?: StripeEventHandler;
  [key: string]: StripeEventHandler | undefined;
}

export interface WebhookHandleResult {
  received: boolean;
  processed: number;
  errors: string[];
}

export interface ConstructEventOptions {
  payload: string | Buffer;
  headers: IncomingHttpHeaders;
  secret: string;
}

export class StripeWebhookHandler {
  private stripe: Stripe;
  private webhookSecret: string;
  private handlers: HandlerRegistry;
  private signatureHeader = 'stripe-signature';

  constructor(config: StripeWebhookHandlerConfig) {
    this.stripe = new Stripe(config.apiKey, {
      apiVersion: (config.apiVersion as Stripe.LatestApiVersion) || '2024-11-20.acacia',
      typescript: true,
    });
    this.webhookSecret = config.webhookSecret;
    this.handlers = {};
  }

  /**
   * Register an event handler
   */
  on(eventType: string, handler: StripeEventHandler): this {
    this.handlers[eventType] = handler;
    return this;
  }

  /**
   * Register multiple handlers at once
   */
  register(handlers: Partial<HandlerRegistry>): this {
    for (const [eventType, handler] of Object.entries(handlers)) {
      if (handler) {
        this.handlers[eventType] = handler;
      }
    }
    return this;
  }

  /**
   * Verify webhook signature and construct event
   */
  constructEvent(payload: string | Buffer, headers: IncomingHttpHeaders): Stripe.Event {
    const signature = headers[this.signatureHeader];

    if (!signature) {
      throw new Error(`Missing ${this.signatureHeader} header`);
    }

    return this.stripe.webhooks.constructEvent(
      payload,
      signature,
      this.webhookSecret
    );
  }

  /**
   * Verify event signature (alias for constructEvent)
   */
  verifyEvent(payload: string | Buffer, headers: IncomingHttpHeaders): Stripe.Event {
    return this.constructEvent(payload, headers);
  }

  /**
   * Handle incoming webhook request
   */
  async handleWebhook(
    payload: string | Buffer,
    headers: IncomingHttpHeaders
  ): Promise<WebhookHandleResult> {
    const errors: string[] = [];
    let processed = 0;

    let event: Stripe.Event;
    try {
      event = this.constructEvent(payload, headers);
    } catch (error: any) {
      throw new Error(`Webhook signature verification failed: ${error.message}`);
    }

    const handler = this.handlers[event.type];
    if (handler) {
      try {
        await handler(event);
        processed++;
      } catch (error: any) {
        errors.push(`Handler for ${event.type} failed: ${error.message}`);
      }
    }

    return { received: true, processed, errors };
  }

  /**
   * Handle raw Express/Next.js webhook request
   */
  async handleRequest(req: { body: any; headers: IncomingHttpHeaders }): Promise<WebhookHandleResult> {
    let payload = req.body;

    // If body is already parsed, convert back to buffer/string for signature verification
    if (typeof payload !== 'string' && !Buffer.isBuffer(payload)) {
      // For Express with express.raw() this won't happen, but for safety
      payload = JSON.stringify(payload);
    }

    return this.handleWebhook(payload, req.headers);
  }

  /**
   * Get the Stripe client for API operations
   */
  getClient(): Stripe {
    return this.stripe;
  }

  /**
   * Convenience: Create a payment intent
   */
  async createPaymentIntent(params: {
    amount: number;
    currency: string;
    customer?: string;
    email?: string;
    metadata?: Record<string, string>;
    description?: string;
    receipt_email?: string;
  }): Promise<Stripe.PaymentIntent> {
    return this.stripe.paymentIntents.create({
      amount: params.amount,
      currency: params.currency,
      customer: params.customer,
      receipt_email: params.receipt_email,
      description: params.description,
      metadata: params.metadata,
    });
  }

  /**
   * Convenience: Create a customer
   */
  async createCustomer(params: {
    email?: string;
    name?: string;
    phone?: string;
    metadata?: Record<string, string>;
  }): Promise<Stripe.Customer> {
    return this.stripe.customers.create({
      email: params.email,
      name: params.name,
      phone: params.phone,
      metadata: params.metadata,
    });
  }

  /**
   * Convenience: Create a checkout session
   */
  async createCheckoutSession(params: {
    mode: 'payment' | 'subscription' | 'setup';
    lineItems?: Array<{ price: string; quantity?: number }>;
    customer?: string;
    customerEmail?: string;
    successUrl: string;
    cancelUrl: string;
    metadata?: Record<string, string>;
  }): Promise<Stripe.Checkout.Session> {
    return this.stripe.checkout.sessions.create({
      mode: params.mode,
      line_items: params.lineItems,
      customer: params.customer,
      customer_email: params.customerEmail,
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      metadata: params.metadata,
    });
  }

  /**
   * Convenience: Retrieve a payment intent
   */
  async retrievePaymentIntent(id: string): Promise<Stripe.PaymentIntent> {
    return this.stripe.paymentIntents.retrieve(id);
  }

  /**
   * Convenience: Retrieve a customer
   */
  async retrieveCustomer(id: string): Promise<Stripe.Customer> {
    return this.stripe.customers.retrieve(id) as Promise<Stripe.Customer>;
  }

  /**
   * List events (for debugging/recovery)
   */
  async listEvents(params?: { type?: string; created?: { gte?: number } }): Promise<Stripe.ApiList<Stripe.Event>> {
    return this.stripe.events.list(params);
  }
}

/**
 * Express webhook endpoint example
 *
 * import express from 'express';
 * import { StripeWebhookHandler } from './stripe-webhook-handler';
 *
 * const handler = new StripeWebhookHandler({
 *   apiKey: process.env.STRIPE_SECRET_KEY!,
 *   webhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
 * });
 *
 * // Register handlers
 * handler
 *   .on('payment_intent.succeeded', async (event) => {
 *     const paymentIntent = event.data.object as Stripe.PaymentIntent;
 *     console.log('Payment succeeded:', paymentIntent.id);
 *     // Update order status, send receipt, etc.
 *   })
 *   .on('customer.subscription.created', async (event) => {
 *     const subscription = event.data.object as Stripe.Subscription;
 *     console.log('Subscription created:', subscription.id);
 *     // Activate user account, etc.
 *   });
 *
 * const app = express();
 *
 * // IMPORTANT: Use express.raw() for Stripe webhooks - must receive raw body
 * app.post('/webhooks/stripe',
 *   express.raw({ type: 'application/json' }),
 *   async (req, res) => {
 *     try {
 *       const result = await handler.handleWebhook(req.body, req.headers);
 *       console.log(`Processed ${result.processed} events`);
 *       if (result.errors.length > 0) {
 *         console.error('Errors:', result.errors);
 *       }
 *       res.json({ received: true, processed: result.processed });
 *     } catch (error: any) {
 *       console.error('Webhook error:', error.message);
 *       res.status(400).json({ error: error.message });
 *     }
 *   }
 * );
 */

/**
 * Next.js App Router webhook endpoint example
 *
 * import { NextRequest, NextResponse } from 'next/server';
 * import { StripeWebhookHandler } from './stripe-webhook-handler';
 *
 * const handler = new StripeWebhookHandler({
 *   apiKey: process.env.STRIPE_SECRET_KEY!,
 *   webhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
 * });
 *
 * handler.on('payment_intent.succeeded', async (event) => {
 *   // Handle payment success
 * });
 *
 * export async function POST(req: NextRequest) {
 *   const payload = await req.text();
 *   const headers = Object.fromEntries(req.headers.entries());
 *
 *   try {
 *     const result = await handler.handleWebhook(payload, headers);
 *     return NextResponse.json({ received: true, processed: result.processed });
 *   } catch (error: any) {
 *     return NextResponse.json({ error: error.message }, { status: 400 });
 *   }
 * }
 */

/**
 * Local webhook testing with Stripe CLI
 *
 * # Install Stripe CLI
 * brew install stripe/stripe-cli/stripe
 *
 * # Login to Stripe
 * stripe login
 *
 * # Listen for webhooks and forward to local server
 * stripe listen --forward-to localhost:3000/webhooks/stripe
 *
 * # Trigger a test event
 * stripe trigger payment_intent.succeeded
 *
 * # Available test events:
 * stripe trigger checkout.session.completed
 * stripe trigger customer.subscription.created
 * stripe trigger invoice.paid
 */

export default StripeWebhookHandler;
