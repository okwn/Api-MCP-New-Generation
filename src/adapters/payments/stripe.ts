import { ExternalAdapter } from '../types.js';

export const stripeAdapter: ExternalAdapter = {
  id: 'stripe',
  name: 'Stripe',
  category: 'payments',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Stripe',
    description: 'Stripe is a comprehensive payment processing platform providing APIs for accepting payments, managing subscriptions, handling webhooks, and running a global online payment system.',
    useCases: [
      'One-time payments',
      'Subscription billing',
      'Marketplace payments (Connect)',
      'Invoicing',
      'Fraud prevention',
      'Multi-currency support',
    ],
    whenToPrefer: [
      'Building SaaS with subscriptions',
      'Need marketplace/payout functionality',
      'Want built-in PCI compliance',
      'Need extensive payment analytics',
      'Global payment needs with multi-currency',
    ],
    website: 'https://stripe.com/',
    documentationUrl: 'https://stripe.com/docs',
  },

  envVars: [
    {
      name: 'STRIPE_SECRET_KEY',
      description: 'Stripe secret key for server-side operations',
      required: true,
      sensitive: true,
      example: 'your_stripe_secret_key_here',
    },
    {
      name: 'STRIPE_PUBLISHABLE_KEY',
      description: 'Stripe publishable key for client-side',
      required: true,
      sensitive: false,
      example: 'your_stripe_publishable_key_here',
    },
    {
      name: 'STRIPE_WEBHOOK_SECRET',
      description: 'Webhook signing secret for verifying Stripe events',
      required: true,
      sensitive: true,
      example: 'your_stripe_webhook_secret_here',
    },
    {
      name: 'STRIPE_CURRENCY',
      description: 'Default currency for charges',
      required: false,
      defaultValue: 'usd',
      example: 'usd, eur, gbp',
    },
  ],

  envVarSecrets: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Stripe Account',
      description: 'Sign up at stripe.com and complete account setup',
      estimatedTime: '15 minutes',
    },
    {
      order: 2,
      title: 'Get API Keys',
      description: 'Navigate to Developers > API keys and copy keys',
      estimatedTime: '2 minutes',
    },
    {
      order: 3,
      title: 'Set up Webhook Endpoint',
      description: 'Configure webhook endpoint in Stripe Dashboard for payment events',
      command: 'stripe listen --forward-to localhost:3000/webhooks/stripe',
      estimatedTime: '10 minutes',
    },
    {
      order: 4,
      title: 'Enable Test Mode',
      description: 'Use test mode keys during development',
      estimatedTime: '1 minute',
    },
  ],

  setupNotes: [
    'Always use test mode keys during development',
    'Implement webhook signature verification',
    'Handle all payment states (succeeded, failed, pending, etc.)',
    'Store customer and subscription IDs in your database',
  ],

  testStrategy: {
    unitTests: [
      'Price/amount calculations',
      'Webhook event parsing',
      'Payment intent creation logic',
      'Subscription tier calculations',
    ],
    integrationTests: [
      'Complete checkout flow',
      'Webhook handling',
      'Refund processing',
      'Subscription lifecycle',
    ],
    mockStrategy: 'Use Stripe CLI and test mode for integration tests',
    fixtures: ['stripe-fixtures.json'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Test Stripe connection',
      command: 'curl https://api.stripe.com/v1/customers -u $STRIPE_SECRET_KEY',
    },
    {
      type: 'connection-test',
      description: 'Verify webhook signature verification works',
      command: 'stripe listen --print-json --forward-to localhost:3000/webhooks/stripe',
    },
  ],

  failureModes: [
    {
      symptom: 'Invalid API key',
      cause: 'Using test key in production or vice versa',
      solution: 'Verify STRIPE_SECRET_KEY matches environment',
      severity: 'critical',
    },
    {
      symptom: 'Webhook signature verification failed',
      cause: 'Wrong webhook secret or payload tampered',
      solution: 'Verify STRIPE_WEBHOOK_SECRET and ensure raw body is used',
      severity: 'critical',
    },
    {
      symptom: 'Card declined',
      cause: 'Insufficient funds, expired card, or fraud',
      solution: 'Check card details with test card numbers',
      severity: 'high',
    },
    {
      symptom: 'Idempotency key errors',
      cause: 'Duplicate request with same key',
      solution: 'Use unique idempotency keys for each request',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'Cannot test real payments locally',
      'Webhook forwarding needs Stripe CLI or ngrok',
    ],
    requiredServices: ['Stripe CLI for webhook testing'],
    dockerComposeExample: `# Stripe doesn't require Docker, but you need:
# 1. Stripe account with API keys
# 2. Stripe CLI for local webhook testing: stripe listen`,
    emulationOptions: ['Stripe test mode', 'Mock Stripe in unit tests'],
  },

  productionCaveats: {
    requirements: [
      'Use live mode keys in production',
      'Enable payment authentication (3D Secure)',
      'Configure proper webhook endpoints',
      'Set up PCI compliance (Stripe handles most)',
    ],
    monitoring: [
      'Monitor payment success rates',
      'Track failed payments and disputes',
      'Set up alerts for unusual activity',
    ],
    scalingConsiderations: [
      'Stripe handles scaling automatically',
      'Use connection pooling for high volume',
      'Consider Radar for fraud prevention',
    ],
    securityConsiderations: [
      'Never log full card numbers',
      'Use Stripe Elements for card input',
      'Enable 3D Secure for SCA compliance',
      'Store minimal card data (Stripe handles PCI)',
    ],
    backupStrategy: 'Stripe provides payment records; sync to your DB for customer association',
  },

  integrationTemplate: {
    packageName: 'stripe',
    imports: [
      "import Stripe from 'stripe';",
    ],
    clientSetup: `import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia',
  typescript: true,
});

// Webhook signature verification
export function constructWebhookEvent(
  payload: string | Buffer,
  signature: string,
  webhookSecret: string
): Stripe.Event {
  return stripe.webhooks.constructEvent(
    payload,
    signature,
    webhookSecret
  );
}`,
    basicUsage: `// Create a customer
const customer = await stripe.customers.create({
  email: 'customer@example.com',
  metadata: { userId: '123' },
});

// Create payment intent
const paymentIntent = await stripe.paymentIntents.create({
  amount: 1000, // Amount in cents
  currency: process.env.STRIPE_CURRENCY || 'usd',
  customer: customer.id,
  metadata: { orderId: 'order_123' },
});

// Confirm payment (on frontend with Stripe.js)
const result = await stripe.paymentIntents.confirm(paymentIntent.id, {
  payment_method: 'pm_card_visa',
});

// Create subscription
const subscription = await stripe.subscriptions.create({
  customer: customer.id,
  items: [{ price: 'price_xxxx' }],
  payment_behavior: 'default_incomplete',
});

// Handle webhook event
app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const event = constructWebhookEvent(req.body, req.headers['stripe-signature']!, process.env.STRIPE_WEBHOOK_SECRET!);

  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      await fulfillOrder(paymentIntent.metadata.orderId);
      break;
    case 'customer.subscription.updated':
      // Handle subscription update
      break;
  }

  res.json({ received: true });
});`,
    envExample: `# Stripe Configuration
STRIPE_SECRET_KEY=your_stripe_secret_key_here
STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key_here
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret_here
STRIPE_CURRENCY=usd`,
  },

  // Webhook configuration
  webhookEndpoint: {
    path: '/webhooks/stripe',
    method: 'POST',
    rawBody: true,
    events: [
      'payment_intent.succeeded',
      'payment_intent.payment_failed',
      'checkout.session.completed',
      'customer.subscription.created',
      'customer.subscription.updated',
      'customer.subscription.deleted',
      'invoice.paid',
      'invoice.payment_failed',
    ],
  },

  // Local webhook testing
  localTesting: {
    cliCommand: 'stripe listen --forward-to localhost:3000/webhooks/stripe',
    triggerCommands: [
      'stripe trigger payment_intent.succeeded',
      'stripe trigger checkout.session.completed',
      'stripe trigger customer.subscription.created',
      'stripe trigger invoice.paid',
    ],
    testCards: [
      '4242424242424242 - Successful payment',
      '4000000000000002 - Card declined',
      '4000002500003155 - Requires authentication',
      '4000000000009995 - Insufficient funds',
    ],
  },

  // Post-setup verification
  postSetupChecklist: [
    'API keys configured in environment',
    'Webhook endpoint added in Stripe Dashboard',
    'Webhook secret set in environment',
    'Stripe CLI connected (stripe listen)',
    'Test payment completed successfully',
    'Webhook event received and processed',
    'Test card declined scenario handled',
    'Error logging configured for webhook failures',
  ],

  // Reference to implementation module
  implementationModule: './implementations/payments/stripe-webhook-handler.js',
};

export default stripeAdapter;
