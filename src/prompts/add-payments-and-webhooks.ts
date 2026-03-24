/**
 * Add Payments and Webhooks Prompt
 *
 * Guided workflow for adding payment processing and webhook handling to an API project.
 * Supports Stripe as the primary payment provider.
 */

export interface AddPaymentsAndWebhooksInput {
  projectPath: string;
  paymentProvider?: 'stripe';
  webhookPort?: number;
  includeTestMode?: boolean;
}

export interface AddPaymentsAndWebhooksOutput {
  status: 'success' | 'partial' | 'error';
  paymentConfigured: boolean;
  webhookConfigured: boolean;
  files: Array<{
    path: string;
    action: 'created' | 'modified';
  }>;
  endpoints: string[];
  webhookPath: string;
  envVarsRequired: string[];
  setupSteps: Array<{
    order: number;
    title: string;
    command?: string;
  }>;
  testCards: string[];
  blockers: string[];
}

export const addPaymentsAndWebhooksPrompt = {
  name: 'add_payments_and_webhooks',
  description: 'Add payment processing (Stripe) and webhook handling to an API project. Sets up payment intents, customer management, and webhook event processing.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Path to the API project (absolute path)',
      required: true,
    },
    {
      name: 'paymentProvider',
      description: 'Payment provider (only stripe is supported currently)',
      required: false,
      default: 'stripe',
    },
    {
      name: 'webhookPort',
      description: 'Port for local webhook testing server (default: 3000)',
      required: false,
      default: '3000',
    },
    {
      name: 'includeTestMode',
      description: 'Include test mode configuration and test card examples (default: true)',
      required: false,
      default: 'true',
    },
  ],

  getActionPlan: (input: AddPaymentsAndWebhooksInput): string => {
    const port = input.webhookPort || 3000;

    return `
# Add Payments and Webhooks Action Plan

## Project: ${input.projectPath}
## Payment Provider: ${input.paymentProvider || 'stripe'}
## Webhook Port: ${port}

## Phase 1: Stripe SDK Setup
1. Install: stripe
2. Create src/services/stripe-client.ts
3. Initialize Stripe with secret key
4. Export typed client for use throughout app

## Phase 2: Payment Service
1. Create src/services/payment-service.ts
2. Implement:
   - createPaymentIntent(amount, currency, metadata)
   - createCustomer(email, name, metadata)
   - getCustomer(id)
   - listPaymentMethods(customerId)
   - refundPayment(paymentIntentId, amount?)
3. Add proper error handling for:
   - StripeCardError (user-facing card errors)
   - StripeRateLimitError (retry with backoff)
   - StripeAPIError (log and return 500)

## Phase 3: Webhook Handler
1. Create src/webhooks/stripe-webhook-handler.ts
2. Implement signature verification
3. Create event handler registry:
   - payment_intent.succeeded
   - payment_intent.payment_failed
   - customer.subscription.created
   - customer.subscription.updated
   - customer.subscription.deleted
   - invoice.paid
   - invoice.payment_failed
4. Add idempotency handling

## Phase 4: Webhook Endpoint
1. Create POST /webhooks/stripe endpoint
2. Use raw body parser (not JSON)
3. Verify signature before processing
4. Return 200 quickly, process async

## Phase 5: Environment Variables
STRIPE_SECRET_KEY=your_stripe_secret_key_here
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret_here
${input.includeTestMode !== false ? `
# Test mode cards:
# 4242424242424242 - succeeds
# 4000000000000002 - fails
` : ''}

## Phase 6: Local Webhook Testing
1. Install Stripe CLI if not present
2. Command to forward webhooks locally:
   stripe listen --forward-to localhost:${port}/webhooks/stripe
3. Show how to trigger test events:
   stripe trigger payment_intent.succeeded

## Phase 7: Security Checklist
1. Verify webhook signatures on every request
2. Never log raw payment card data
3. Use HTTPS in production
4. Implement rate limiting on payment endpoints
5. Store Stripe customer IDs, not card details

## Stop Conditions - ASK FOR CONFIRMATION:
- If STRIPE_SECRET_KEY is not set (show required env vars, ask to continue without or abort)
- If webhook secret not configured (warn about signature verification being disabled)
- If existing webhook handler detected (confirm overwrite vs abort)

## Auto-Continue Conditions:
- Missing packages will be added to package.json
- Example .env entries will be added to .env.example
- Webhook endpoint will be registered in routes
- Test card numbers will be documented but not hardcoded anywhere
`;
  },
};

export default addPaymentsAndWebhooksPrompt;
