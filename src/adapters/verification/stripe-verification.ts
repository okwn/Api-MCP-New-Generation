import Stripe from 'stripe';
import { StripeWebhookHandler } from '../implementations/payments/stripe-webhook-handler.js';

export interface StripeVerificationResult {
  success: boolean;
  apiKeyValid: boolean;
  webhookSecretValid: boolean;
  testCustomerCreated: boolean;
  testPaymentIntentCreated: boolean;
  errors: string[];
  details: {
    hasSecretKey: boolean;
    hasWebhookSecret: boolean;
    mode: 'test' | 'live';
  };
}

export async function verifyStripeAdapter(
  secretKey: string,
  webhookSecret?: string
): Promise<StripeVerificationResult> {
  const result: StripeVerificationResult = {
    success: false,
    apiKeyValid: false,
    webhookSecretValid: false,
    testCustomerCreated: false,
    testPaymentIntentCreated: false,
    errors: [],
    details: {
      hasSecretKey: !!secretKey,
      hasWebhookSecret: !!webhookSecret,
      mode: secretKey.startsWith('sk_live') ? 'live' : 'test',
    },
  };

  const stripe = new Stripe(secretKey);

  // 1. Verify API key
  try {
    await stripe.customers.list({ limit: 1 });
    result.apiKeyValid = true;
  } catch (error: any) {
    if (error.type === 'StripeAuthenticationError') {
      result.errors.push('API key is invalid');
    } else if (error.type === 'StripeCardError') {
      // Card errors still mean API key is valid
      result.apiKeyValid = true;
    } else {
      result.errors.push(`API key verification failed: ${error.message}`);
    }
  }

  if (!result.apiKeyValid) {
    return result;
  }

  // 2. Verify webhook secret format (if provided)
  if (webhookSecret) {
    try {
      if (!webhookSecret.startsWith('whsec_')) {
        result.errors.push('Webhook secret should start with whsec_');
      } else {
        // Verify format is correct by instantiating handler
        // Full verification requires actual webhook payload
        new StripeWebhookHandler({
          apiKey: secretKey,
          webhookSecret: webhookSecret,
        });
        result.webhookSecretValid = true;
      }
    } catch (error: any) {
      result.errors.push(`Webhook secret verification failed: ${error.message}`);
    }
  }

  // 3. Create and delete test customer
  try {
    const customer = await stripe.customers.create({
      email: `test-${Date.now()}@verification.stripe.dev`,
      name: 'Verification Test Customer',
      metadata: {
        verification: 'true',
        created_at: new Date().toISOString(),
      },
    });

    // Clean up
    await stripe.customers.del(customer.id);
    result.testCustomerCreated = true;
  } catch (error: any) {
    result.errors.push(`Customer creation failed: ${error.message}`);
  }

  // 4. Create and cancel test payment intent
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: 100, // $1.00
      currency: 'usd',
      metadata: {
        verification: 'true',
      },
    });

    // Cancel immediately
    await stripe.paymentIntents.cancel(paymentIntent.id);
    result.testPaymentIntentCreated = true;
  } catch (error: any) {
    result.errors.push(`PaymentIntent creation failed: ${error.message}`);
  }

  result.success = result.apiKeyValid && result.errors.length === 0;

  return result;
}

/**
 * Stripe Troubleshooting Guide
 */
export const STRIPE_TROUBLESHOOTING = {
  'No API key provided': {
    symptom: 'API key not found',
    cause: 'STRIPE_SECRET_KEY not set or not loaded',
    solution: 'Verify environment variable is set and loaded correctly.',
  },
  'Invalid API Key': {
    symptom: 'Authentication failed',
    cause: 'Wrong or expired API key',
    solution: 'Get new keys from Stripe Dashboard > Developers > API keys.',
  },
  'stripe.signature verification failed': {
    symptom: 'Webhook signature mismatch',
    cause: 'Wrong webhook secret or payload tampered',
    solution: 'Verify STRIPE_WEBHOOK_SECRET matches Dashboard > Webhooks.',
  },
  'webhook: endpoint not found': {
    symptom: 'Webhook endpoint not configured',
    cause: 'Webhook URL not registered in Stripe Dashboard',
    solution: 'Add webhook endpoint in Stripe Dashboard > Webhooks.',
  },
  'Rate limit exceeded': {
    symptom: 'Too many API requests',
    cause: 'Exceeded Stripe rate limits',
    solution: 'Implement exponential backoff. Batch operations where possible.',
  },
  'Cannot charge test mode from live key': {
    symptom: 'Wrong key mode',
    cause: 'Using live key with test data or vice versa',
    solution: 'Use sk_test for test mode, sk_live for production.',
  },
};

export default verifyStripeAdapter;
