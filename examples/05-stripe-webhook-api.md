# Example 5: Stripe Webhook-Enabled API

**Use Case:** API handling payments, subscriptions, and webhook events from Stripe
**Difficulty:** Advanced
**Stack:** Express + Stripe + Webhooks

---

## Architecture

```
┌─────────────────┐      ┌─────────────────┐
│   Stripe        │─────▶│   Express API    │
│   Dashboard     │      │   :3000          │
│                   │      │   /webhooks/     │
└─────────────────┘      │   /payments/      │
                          └─────────────────┘
                                   │
                                   ▼
                          ┌─────────────────┐
                          │   PostgreSQL    │
                          │   (customers,   │
                          │    subscriptions)│
                          └─────────────────┘
```

---

## Step 1: Project Setup

```bash
mkdir stripe-api && cd stripe-api

cat > package.json << 'EOF'
{
  "name": "stripe-api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run",
    "stripe:login": "stripe login",
    "stripe:listen": "stripe listen --forward-to localhost:3000/webhooks/stripe"
  },
  "dependencies": {
    "express": "^4.18.2",
    "stripe": "^14.10.0",
    "zod": "^3.22.4",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "typescript": "^5.3.0",
    "tsx": "^4.6.0",
    "vitest": "^1.1.0"
  }
}
EOF

npm install
```

---

## Step 2: Database Schema

```sql
-- migrations/001_stripe_schema.sql

CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_customer_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_subscription_id TEXT UNIQUE NOT NULL,
  stripe_customer_id TEXT NOT NULL REFERENCES customers(stripe_customer_id),
  status TEXT NOT NULL,
  plan_id TEXT,
  current_period_start TIMESTAMP WITH TIME ZONE,
  current_period_end TIMESTAMP WITH TIME ZONE,
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_invoice_id TEXT UNIQUE NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(stripe_customer_id),
  subscription_id TEXT REFERENCES subscriptions(stripe_subscription_id),
  amount_paid INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  status TEXT NOT NULL,
  invoice_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_product_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE prices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_price_id TEXT UNIQUE NOT NULL,
  product_id UUID NOT NULL REFERENCES products(id),
  unit_amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  recurring_interval TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

---

## Step 3: Express Application

```typescript
// src/index.ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from 'dotenv';
import { stripeWebhookHandler } from './webhooks/stripe.js';
import { paymentsRouter } from './routes/payments.js';
import { customersRouter } from './routes/customers.js';
import { productsRouter } from './routes/products.js';

config();

const app = express();
const PORT = process.env.PORT || 3000;

// Webhook route MUST be before express.json()
// Stripe needs raw body for signature verification
app.use('/webhooks/stripe', express.raw({ type: 'application/json' }), stripeWebhookHandler);

// Regular routes with JSON parsing
app.use(cors({
  origin: process.env.CORS_ORIGIN,
  credentials: true,
}));
app.use(helmet());
app.use(express.json());

// API routes
app.use('/payments', paymentsRouter);
app.use('/customers', customersRouter);
app.use('/products', productsRouter);

// Health check (no Stripe - simple)
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    stripe_configured: !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET),
  });
});

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
```

---

## Step 4: Stripe Client & Webhook Handler

```typescript
// src/lib/stripe.ts
import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

export default stripe;
```

```typescript
// src/webhooks/stripe.ts
import { Router } from 'express';
import Stripe from 'stripe';
import { stripe } from '../lib/stripe.js';

export const stripeWebhookHandler = Router();

// Event types we handle
const WEBHOOK_EVENTS = {
  'customer.created': true,
  'customer.updated': true,
  'customer.deleted': true,
  'customer.subscription.created': true,
  'customer.subscription.updated': true,
  'customer.subscription.deleted': true,
  'invoice.paid': true,
  'invoice.payment_failed': true,
  'invoice.finalized': true,
  'payment_intent.succeeded': true,
  'payment_intent.payment_failed': true,
};

stripeWebhookHandler.post('/', async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      webhookSecret
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Only handle events we care about
  if (!WEBHOOK_EVENTS[event.type as keyof typeof WEBHOOK_EVENTS]) {
    return res.json({ received: true, skipped: true });
  }

  console.log(`Processing webhook: ${event.type}`);

  try {
    switch (event.type) {
      case 'customer.created':
      case 'customer.updated':
        await handleCustomerUpsert(event.data.object as Stripe.Customer);
        break;

      case 'customer.deleted':
        await handleCustomerDelete(event.data.object as Stripe.Customer);
        break;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubscriptionUpsert(event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDelete(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.paid':
      case 'invoice.finalized':
        await handleInvoice(event.data.object as Stripe.Invoice);
        break;

      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;

      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
        break;
    }

    return res.json({ received: true, processed: true });
  } catch (err: any) {
    console.error(`Error processing ${event.type}:`, err);
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// Handler functions (simplified - would connect to database in real implementation)
async function handleCustomerUpsert(customer: Stripe.Customer) {
  console.log('Customer upsert:', customer.id, customer.email);
  // TODO: Upsert to customers table
}

async function handleCustomerDelete(customer: Stripe.Customer) {
  console.log('Customer deleted:', customer.id);
  // TODO: Delete from customers table
}

async function handleSubscriptionUpsert(subscription: Stripe.Subscription) {
  console.log('Subscription upsert:', subscription.id, subscription.status);
  // TODO: Upsert to subscriptions table
}

async function handleSubscriptionDelete(subscription: Stripe.Subscription) {
  console.log('Subscription deleted:', subscription.id);
  // TODO: Delete from subscriptions table
}

async function handleInvoice(invoice: Stripe.Invoice) {
  console.log('Invoice:', invoice.id, invoice.amount_paid, invoice.status);
  // TODO: Insert to invoices table
}

async function handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
  console.log('Invoice payment failed:', invoice.id);
  // TODO: Send notification email
}

async function handlePaymentIntentSucceeded(intent: Stripe.PaymentIntent) {
  console.log('Payment succeeded:', intent.id, intent.amount);
  // TODO: Fulfill order
}

async function handlePaymentIntentFailed(intent: Stripe.PaymentIntent) {
  console.log('Payment failed:', intent.id);
  // TODO: Notify customer
}
```

---

## Step 5: Payment Routes

```typescript
// src/routes/payments.ts
import { Router } from 'express';
import Stripe from 'stripe';
import { z } from 'zod';
import { stripe } from '../lib/stripe.js';

export const paymentsRouter = Router();

const createPaymentIntentSchema = z.object({
  amount: z.number().min(100), // Amount in cents
  currency: z.string().default('usd'),
  customerId: z.string().optional(),
  metadata: z.record(z.string()).optional(),
});

const createSubscriptionSchema = z.object({
  customerId: z.string(),
  priceId: z.string(),
});

// Create a payment intent
paymentsRouter.post('/payment-intents', async (req, res) => {
  try {
    const body = createPaymentIntentSchema.parse(req.body);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: body.amount,
      currency: body.currency,
      customer: body.customerId,
      metadata: body.metadata || {},
      automatic_payment_methods: {
        enabled: true,
      },
    });

    return res.json({
      clientSecret: paymentIntent.client_secret,
      id: paymentIntent.id,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Create payment intent error:', error);
    return res.status(500).json({ error: 'Failed to create payment intent' });
  }
});

// Confirm payment intent
paymentsRouter.post('/payment-intents/:id/confirm', async (req, res) => {
  const { id } = req.params;

  try {
    const paymentIntent = await stripe.paymentIntents.confirm(id);

    return res.json({
      id: paymentIntent.id,
      status: paymentIntent.status,
    });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});

// Create subscription
paymentsRouter.post('/subscriptions', async (req, res) => {
  try {
    const body = createSubscriptionSchema.parse(req.body);

    const subscription = await stripe.subscriptions.create({
      customer: body.customerId,
      items: [{ price: body.priceId }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
    });

    const latestInvoice = subscription.latest_invoice as Stripe.Invoice;
    const clientSecret = latestInvoice.payment_intent?.client_secret;

    return res.json({
      subscriptionId: subscription.id,
      clientSecret,
      status: subscription.status,
    });
  } catch (error: any) {
    console.error('Create subscription error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Cancel subscription
paymentsRouter.delete('/subscriptions/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const subscription = await stripe.subscriptions.cancel(id);

    return res.json({
      id: subscription.id,
      status: subscription.status,
      cancel_at_period_end: subscription.cancel_at_period_end,
    });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});

// Get customer payment methods
paymentsRouter.get('/customers/:id/payment-methods', async (req, res) => {
  const { id } = req.params;

  try {
    const paymentMethods = await stripe.customers.listPaymentMethods(id, {
      type: 'card',
    });

    return res.json({
      data: paymentMethods.data.map(pm => ({
        id: pm.id,
        brand: pm.card?.brand,
        last4: pm.card?.last4,
        exp_month: pm.card?.exp_month,
        exp_year: pm.card?.exp_year,
      })),
    });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});
```

---

## Step 6: Customer & Product Routes

```typescript
// src/routes/customers.ts
import { Router } from 'express';
import Stripe from 'stripe';
import { z } from 'zod';
import { stripe } from '../lib/stripe.js';

export const customersRouter = Router();

const createCustomerSchema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
  metadata: z.record(z.string()).optional(),
});

// Create customer
customersRouter.post('/', async (req, res) => {
  try {
    const body = createCustomerSchema.parse(req.body);

    const customer = await stripe.customers.create({
      email: body.email,
      name: body.name,
      metadata: body.metadata,
    });

    return res.status(201).json({
      id: customer.id,
      email: customer.email,
      name: customer.name,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    return res.status(500).json({ error: error.message });
  }
});

// Get customer
customersRouter.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const customer = await stripe.customers.retrieve(id);

    if (customer.deleted) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    return res.json({
      id: customer.id,
      email: customer.email,
      name: customer.name,
      balance: customer.balance,
      currency: customer.currency,
    });
  } catch (error: any) {
    return res.status(404).json({ error: 'Customer not found' });
  }
});

// Update customer
customersRouter.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, email, metadata } = req.body;

  try {
    const customer = await stripe.customers.update(id, {
      name,
      email,
      metadata,
    });

    return res.json({
      id: customer.id,
      email: customer.email,
      name: customer.name,
    });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});

// Delete customer
customersRouter.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const customer = await stripe.customers.del(id);

    return res.json({ deleted: customer.deleted, id: customer.id });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});
```

```typescript
// src/routes/products.ts
import { Router } from 'express';
import Stripe from 'stripe';
import { z } from 'zod';
import { stripe } from '../lib/stripe.js';

export const productsRouter = Router();

const createProductSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  active: z.boolean().default(true),
});

const createPriceSchema = z.object({
  productId: z.string(),
  unitAmount: z.number(),
  currency: z.string().default('usd'),
  recurringInterval: z.enum(['day', 'week', 'month', 'year']).optional(),
});

// List products
productsRouter.get('/', async (req, res) => {
  try {
    const { active = 'true' } = req.query;

    const products = await stripe.products.list({
      active: active === 'true',
      limit: 100,
    });

    return res.json({
      data: products.data.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        active: p.active,
      })),
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Create product
productsRouter.post('/', async (req, res) => {
  try {
    const body = createProductSchema.parse(req.body);

    const product = await stripe.products.create({
      name: body.name,
      description: body.description,
      active: body.active,
    });

    return res.status(201).json({
      id: product.id,
      name: product.name,
      description: product.description,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    return res.status(500).json({ error: error.message });
  }
});

// Get product prices
productsRouter.get('/:id/prices', async (req, res) => {
  const { id } = req.params;

  try {
    const prices = await stripe.prices.list({
      product: id,
      limit: 100,
    });

    return res.json({
      data: prices.data.map(p => ({
        id: p.id,
        unitAmount: p.unit_amount,
        currency: p.currency,
        recurring: p.recurring,
        active: p.active,
      })),
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Create price for product
productsRouter.post('/:id/prices', async (req, res) => {
  const { id } = req.params;

  try {
    const body = createPriceSchema.parse(req.body);

    const price = await stripe.prices.create({
      product: id,
      unit_amount: body.unitAmount,
      currency: body.currency,
      recurring: body.recurringInterval ? {
        interval: body.recurringInterval,
      } : undefined,
    });

    return res.status(201).json({
      id: price.id,
      unitAmount: price.unit_amount,
      currency: price.currency,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    return res.status(500).json({ error: error.message });
  }
});
```

---

## Step 7: Environment Variables

```bash
# .env
NODE_ENV=development
PORT=3000
STRIPE_SECRET_KEY="your_stripe_secret_key_here"
STRIPE_WEBHOOK_SECRET="your_stripe_webhook_secret_here"
CORS_ORIGIN="http://localhost:5173"
DATABASE_URL="postgresql://..."
```

```bash
# .env.example
NODE_ENV=development
PORT=3000
# Get from https://dashboard.stripe.com/apikeys
STRIPE_SECRET_KEY="your_stripe_secret_key_here"
# Get from https://dashboard.stripe.com/webhooks
STRIPE_WEBHOOK_SECRET="your_stripe_webhook_secret_here"
CORS_ORIGIN="http://localhost:5173"
# Stripe test mode cards:
# 4242424242424242 - succeeds
# 4000000000000002 - always fails
# 4000002500003155 - requires authentication
```

---

## Step 8: Local Webhook Testing

```bash
# 1. Install Stripe CLI
# macOS:
brew install stripe/stripe-cli/stripe

# Windows:
# Download from https://github.com/stripe/stripe-cli/releases

# 2. Login to Stripe
stripe login

# 3. Start listening for webhooks
stripe listen --forward-to localhost:3000/webhooks/stripe

# This outputs:
# Ready! You are listening to webhooks on localhost:3000
# 2024-01-01 12:00:00   <=  123456789  customer.created

# 4. Copy the webhook signing secret and set it
export STRIPE_WEBHOOK_SECRET="your_stripe_webhook_secret_here"

# 5. Trigger test events
stripe trigger customer.created
stripe trigger payment_intent.succeeded
stripe trigger invoice.paid
```

---

## Step 9: Verification

```bash
# 1. Start server
npm run dev

# 2. Test health
curl http://localhost:3000/health
# {"status":"healthy","timestamp":"...","stripe_configured":true}

# 3. Create a customer
curl -X POST http://localhost:3000/customers \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","name":"Alice"}'
# {"id":"cus_...","email":"alice@example.com","name":"Alice"}

# 4. Create a payment intent
curl -X POST http://localhost:3000/payments/payment-intents \
  -H "Content-Type: application/json" \
  -d '{"amount":2000,"currency":"usd"}'
# {"clientSecret":"pi_..._secret_...","id":"pi_..."}

# 5. Create a product
curl -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Premium Plan","description":"Monthly subscription"}'
# {"id":"prod_...","name":"Premium Plan"}

# 6. Create a price for the product
PRODUCT_ID="prod_..."
curl -X POST "http://localhost:3000/products/$PRODUCT_ID/prices" \
  -H "Content-Type: application/json" \
  -d '{"unitAmount":999,"currency":"usd","recurringInterval":"month"}'
# {"id":"price_...","unitAmount":999}
```

---

## Common Failures

| Symptom | Cause | Fix |
|---------|-------|-----|
| `No signatures found` | Raw body not captured | Ensure `/webhooks/stripe` uses `express.raw()` before JSON routes |
| `Webhook signature mismatch` | Wrong webhook secret | Copy secret from `stripe listen` output |
| `Customer not found` on subscription | Customer not created first | Create customer before subscription |
| `Card declined` | Test card expired | Use valid test card 4242424242424242 |
| `Always fails in test mode` | Using live key in test | Use sk_test_... not sk_live_... |
| `localhost refused` | Stripe CLI not running | Run `stripe listen` first |

---

## Test Cards

| Number | Behavior |
|--------|----------|
| 4242424242424242 | Always succeeds |
| 4000000000000002 | Always declines |
| 4000002500003155 | Requires authentication |
| 4000000000009995 | Insufficient funds |
| 4000000000000069 | Expired card |

---

## Integration Map Output

```json
{
  "generatedAt": "2026-03-24T12:00:00.000Z",
  "projectPath": "/path/to/stripe-api",
  "projectType": "express-stripe",
  "localEndpoints": [
    { "path": "/health", "method": "GET" },
    { "path": "/webhooks/stripe", "method": "POST" },
    { "path": "/payments/payment-intents", "method": "POST" },
    { "path": "/payments/payment-intents/:id/confirm", "method": "POST" },
    { "path": "/payments/subscriptions", "method": "POST" },
    { "path": "/payments/subscriptions/:id", "method": "DELETE" },
    { "path": "/customers", "method": "POST" },
    { "path": "/customers/:id", "method": "GET" },
    { "path": "/customers/:id", "method": "PUT" },
    { "path": "/customers/:id", "method": "DELETE" },
    { "path": "/products", "method": "GET" },
    { "path": "/products", "method": "POST" },
    { "path": "/products/:id/prices", "method": "GET" },
    { "path": "/products/:id/prices", "method": "POST" }
  ],
  "externalServices": [
    {
      "adapterId": "stripe",
      "name": "Stripe",
      "category": "payments",
      "status": "configured",
      "envVars": ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
      "webhookEvents": [
        "customer.created",
        "customer.subscription.created",
        "invoice.paid",
        "payment_intent.succeeded"
      ]
    }
  ],
  "webhookEntrypoints": [
    {
      "path": "/webhooks/stripe",
      "method": "POST",
      "handler": "src/webhooks/stripe.ts",
      "events": ["customer.*", "invoice.*", "payment_intent.*", "customer.subscription.*"],
      "verifySignature": true
    }
  ],
  "envVarGroups": [
    {
      "name": "Stripe",
      "variables": [
        { "name": "STRIPE_SECRET_KEY", "required": true, "sensitive": true },
        { "name": "STRIPE_WEBHOOK_SECRET", "required": true, "sensitive": true }
      ]
    }
  ],
  "risks": [
    {
      "category": "security",
      "severity": "high",
      "title": "Webhook signature verification",
      "description": "All webhook events must be verified with Stripe signature",
      "mitigation": "Implemented in stripeWebhookHandler"
    }
  ],
  "rolloutReadiness": {
    "overall": "ready",
    "checks": [
      { "name": "Webhook signature verification", "status": "pass" },
      { "name": "Idempotent webhook handling", "status": "warning", "details": "Should add deduplication" },
      { "name": "Database schema for Stripe data", "status": "pass" }
    ],
    "blockers": []
  }
}
```
