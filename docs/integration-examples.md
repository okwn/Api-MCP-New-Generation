# Integration Examples

This document provides complete integration examples for common service combinations, showing how to set up and use each stack effectively.

## Table of Contents

1. [JWT + PostgreSQL + AWS S3](#jwt--postgresql--aws-s3)
2. [Supabase Auth + Supabase DB + Supabase Storage](#supabase-auth--supabase-db--supabase-storage)
3. [Clerk + Stripe + PostgreSQL](#clerk--stripe--postgresql)
4. [Additional Stacks](#additional-stacks)

---

## JWT + PostgreSQL + AWS S3

A classic, self-contained stack ideal for developers who want full control and no vendor lock-in.

### When to Use This Stack

- Building a SaaS product
- Need ACID-compliant transactions
- Want to avoid monthly vendor fees
- Self-hosting preference
- Enterprise compliance requirements

### Prerequisites

```bash
# Install dependencies
npm install pg jsonwebtoken bcryptjs @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
npm install -D @types/pg @types/jsonwebtoken @types/bcryptjs
```

### Environment Configuration

```env
# Database
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=myapp_development
DATABASE_USER=postgres
DATABASE_PASSWORD=secretpassword
DATABASE_SSL=false

# JWT Authentication
JWT_SECRET=your-super-secret-key-at-least-32-characters-long
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d
JWT_ISSUER=https://api.example.com
JWT_AUDIENCE=https://app.example.com
JWT_ALGORITHM=HS256

# AWS S3
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
AWS_REGION=us-east-1
S3_BUCKET_NAME=myapp-storage
```

### Database Setup

```typescript
// src/db/index.ts
import { Pool } from 'pg';

export const pool = new Pool({
  host: process.env.DATABASE_HOST,
  port: parseInt(process.env.DATABASE_PORT || '5432'),
  database: process.env.DATABASE_NAME,
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  max: 20,
});

// Initialize database tables
export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      token_hash VARCHAR(255) NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
  `);
}
```

### Authentication Setup

```typescript
// src/auth/jwt.ts
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.JWT_SECRET!;
const ACCESS_EXPIRY = process.env.JWT_ACCESS_TOKEN_EXPIRY || '15m';
const REFRESH_EXPIRY = process.env.JWT_REFRESH_TOKEN_EXPIRY || '7d';

export interface TokenPayload {
  userId: string;
  email: string;
  roles?: string[];
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateTokens(payload: TokenPayload): Tokens {
  const accessToken = jwt.sign(payload, JWT_SECRET, {
    expiresIn: ACCESS_EXPIRY,
    issuer: process.env.JWT_ISSUER,
    audience: process.env.JWT_AUDIENCE,
  });

  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, JWT_SECRET, {
    expiresIn: REFRESH_EXPIRY,
  });

  return { accessToken, refreshToken };
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, JWT_SECRET) as TokenPayload;
}
```

### S3 Storage Setup

```typescript
// src/storage/s3.ts
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

export async function uploadFile(
  key: string,
  body: Buffer,
  contentType: string
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
    Body: body,
    ContentType: contentType,
  });

  await s3Client.send(command);
  return key;
}

export async function getSignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn });
}

export async function deleteFile(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
  });

  await s3Client.send(command);
}
```

### API Routes Example

```typescript
// src/routes/auth.ts
import express from 'express';
import { pool } from '../db';
import { hashPassword, verifyPassword, generateTokens, verifyToken } from '../auth/jwt';

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { email, password } = req.body;

    const passwordHash = await hashPassword(password);
    const result = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email',
      [email, passwordHash]
    );

    const user = result.rows[0];
    const tokens = generateTokens({ userId: user.id, email: user.email });

    res.json({ user, ...tokens });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const valid = await verifyPassword(password, user.password_hash);

    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const tokens = generateTokens({ userId: user.id, email: user.email });
    res.json({ user: { id: user.id, email: user.email }, ...tokens });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

export default router;
```

---

## Supabase Auth + Supabase DB + Supabase Storage

A unified stack with built-in real-time capabilities, ideal for rapid development and prototyping.

### When to Use This Stack

- Rapid MVP development
- Startups needing quick iteration
- Real-time features required
- Limited backend development resources
- Mobile apps with user-generated content

### Prerequisites

```bash
# Install dependencies
npm install @supabase/supabase-js
```

### Environment Configuration

```env
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_STORAGE_BUCKET=user-uploads
```

### Client Setup

```typescript
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!,
  {
    auth: {
      persistSession: typeof window !== 'undefined',
      autoRefreshToken: true,
    },
  }
);

// Admin client for server-side operations
export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      persistSession: false,
    },
  }
);
```

### Database Schema (Run in Supabase SQL Editor)

```sql
-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Profiles table
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Posts table with RLS
CREATE TABLE posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS Policies
CREATE POLICY "Users can view all profiles" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can view all posts" ON posts
  FOR SELECT USING (true);

CREATE POLICY "Users can create own posts" ON posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own posts" ON posts
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own posts" ON posts
  FOR DELETE USING (auth.uid() = user_id);

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (new.id, new.email);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### File Upload with Supabase Storage

```typescript
// src/lib/storage.ts
import { supabase, supabaseAdmin } from './supabase';

export async function uploadUserAvatar(
  userId: string,
  file: Buffer,
  fileName: string,
  contentType: string
): Promise<string> {
  const filePath = `avatars/${userId}/${fileName}`;

  const { data, error } = await supabaseAdmin.storage
    .from(process.env.SUPABASE_STORAGE_BUCKET!)
    .upload(filePath, file, {
      contentType,
      upsert: true,
    });

  if (error) throw error;

  // Get public URL
  const { data: urlData } = supabase.storage
    .from(process.env.SUPABASE_STORAGE_BUCKET!)
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

export async function deleteUserAvatar(userId: string): Promise<void> {
  const { error } = await supabaseAdmin.storage
    .from(process.env.SUPABASE_STORAGE_BUCKET!)
    .remove([`avatars/${userId}`]);

  if (error) throw error;
}
```

### Real-time Subscriptions

```typescript
// src/lib/realtime.ts
import { supabase } from './supabase';
import type { Post } from '../types';

export function subscribeToPosts(callback: (post: Post) => void) {
  const channel = supabase
    .channel('posts')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'posts',
      },
      (payload) => {
        callback(payload.new as Post);
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'posts',
      },
      (payload) => {
        callback(payload.new as Post);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
```

### API Routes Example

```typescript
// src/routes/posts.ts
import express from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { uploadUserAvatar } from '../lib/storage';

const router = express.Router();

// Get all posts
router.get('/', async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('posts')
    .select('*, profiles(display_name, avatar_url)')
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error });
  res.json(data);
});

// Create post
router.post('/', async (req, res) => {
  const { title, content } = req.body;
  const authHeader = req.headers.authorization;
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  // Verify token with Supabase
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const { data, error } = await supabaseAdmin
    .from('posts')
    .insert({
      title,
      content,
      user_id: user.id,
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error });
  res.json(data);
});

export default router;
```

---

## Clerk + Stripe + PostgreSQL

A production-ready SaaS stack with beautiful auth UI, comprehensive payments, and a flexible database.

### When to Use This Stack

- Building a SaaS product with subscriptions
- Need beautiful, built-in auth UI
- Complex billing scenarios (usage-based, tiers, etc.)
- B2B or B2C applications
- Want to focus on product, not auth infrastructure

### Prerequisites

```bash
# Install dependencies
npm install @clerk/fastify stripe pg
npm install -D @types/pg
```

### Environment Configuration

```env
# Clerk
CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key_here
CLERK_SECRET_KEY=your_clerk_secret_key_here
CLERK_WEBHOOK_SECRET=your_clerk_webhook_secret_here

# Stripe
STRIPE_SECRET_KEY=your_stripe_secret_key_here
STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key_here
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret_here
STRIPE_CURRENCY=usd

# PostgreSQL
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=myapp_production
DATABASE_USER=postgres
DATABASE_PASSWORD=secretpassword
```

### Clerk Setup

```typescript
// src/middleware/auth.ts
import { clerkClient, clerkPlugin, getAuth } from '@clerk/fastify';
import type { FastifyInstance } from 'fastify';

export async function registerClerkAuth(app: FastifyInstance) {
  await app.register(clerkPlugin);

  // Add auth context to requests
  app.addHook('onRequest', async (request) => {
    request.auth = getAuth(request);
  });
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: ReturnType<typeof getAuth>;
  }
}

// Protect routes
export function requireAuth(handler: (req: any, res: any) => Promise<any>) {
  return async (req: any, res: any) => {
    if (!req.auth?.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    return handler(req, res);
  };
}
```

### Stripe Setup

```typescript
// src/lib/stripe.ts
import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia',
});

// Webhook signature verification
export function constructWebhookEvent(
  payload: string | Buffer,
  signature: string
): Stripe.Event {
  return stripe.webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  );
}

// Create or get Stripe customer
export async function getOrCreateCustomer(
  clerkUserId: string,
  email: string
): Promise<string> {
  // Check if customer exists in your DB first
  const existingCustomer = await pool.query(
    'SELECT stripe_customer_id FROM users WHERE clerk_user_id = $1',
    [clerkUserId]
  );

  if (existingCustomer.rows[0]?.stripe_customer_id) {
    return existingCustomer.rows[0].stripe_customer_id;
  }

  // Create new Stripe customer
  const customer = await stripe.customers.create({
    metadata: { clerk_user_id: clerkUserId },
    email,
  });

  // Save to your DB
  await pool.query(
    'UPDATE users SET stripe_customer_id = $1 WHERE clerk_user_id = $2',
    [customer.id, clerkUserId]
  );

  return customer.id;
}
```

### Subscription Tiers

```typescript
// src/lib/subscriptions.ts
export const PLANS = {
  free: {
    name: 'Free',
    price: 0,
    stripePriceId: null,
    limits: {
      posts: 10,
      storage: 100 * 1024 * 1024, // 100MB
      apiCalls: 1000,
    },
  },
  pro: {
    name: 'Pro',
    price: 9.99,
    stripePriceId: process.env.STRIPE_PRICE_ID_PRO!,
    limits: {
      posts: -1, // unlimited
      storage: 1024 * 1024 * 1024, // 1GB
      apiCalls: 100000,
    },
  },
} as const;

export async function checkUserPlanLimits(
  userId: string,
  usage: { posts?: number; storage?: number; apiCalls?: number }
): Promise<{ allowed: boolean; plan: keyof typeof PLANS }> {
  const result = await pool.query(
    'SELECT subscription_tier FROM users WHERE id = $1',
    [userId]
  );

  const tier = (result.rows[0]?.subscription_tier || 'free') as keyof typeof PLANS;
  const plan = PLANS[tier];

  if (tier === 'free') {
    const allowed = Object.entries(usage).every(([key, value]) => {
      const limit = plan.limits[key as keyof typeof plan.limits];
      return limit === -1 || (value || 0) < limit;
    });
    return { allowed, plan: tier };
  }

  return { allowed: true, plan: tier };
}
```

### API Routes Example

```typescript
// src/routes/subscriptions.ts
import express from 'express';
import { stripe, getOrCreateCustomer } from '../lib/stripe';
import { PLANS } from '../lib/subscriptions';
import { requireAuth } from '../middleware/auth';

const router = express.Router();

// Create checkout session
router.post('/create-checkout', requireAuth(async (req, res) => {
  const { plan } = req.body;
  const planData = PLANS[plan];

  if (!planData || !planData.stripePriceId) {
    return res.status(400).json({ error: 'Invalid plan' });
  }

  const user = await getUser(req.auth.userId);
  const customerId = await getOrCreateCustomer(req.auth.userId, user.email);

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [
      {
        price: planData.stripePriceId,
        quantity: 1,
      },
    ],
    success_url: `${process.env.APP_URL}/dashboard?success=true`,
    cancel_url: `${process.env.APP_URL}/billing?canceled=true`,
    metadata: {
      userId: req.auth.userId,
      plan,
    },
  });

  res.json({ url: session.url });
}));

// Customer portal
router.post('/create-portal', requireAuth(async (req, res) => {
  const user = await getUser(req.auth.userId);

  if (!user.stripe_customer_id) {
    return res.status(400).json({ error: 'No subscription found' });
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripe_customer_id,
    return_url: `${process.env.APP_URL}/dashboard`,
  });

  res.json({ url: session.url });
}));

// Webhook handler
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature']!;

  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(req.body, sig);
  } catch (err) {
    return res.status(400).send('Webhook signature verification failed');
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const plan = session.metadata?.plan;

      if (userId && plan) {
        await pool.query(
          'UPDATE users SET subscription_tier = $1 WHERE clerk_user_id = $2',
          [plan, userId]
        );
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      await pool.query(
        'UPDATE users SET subscription_tier = $1 WHERE stripe_customer_id = $2',
        ['free', customerId]
      );
      break;
    }
  }

  res.json({ received: true });
});

async function getUser(clerkUserId: string) {
  const result = await pool.query(
    'SELECT * FROM users WHERE clerk_user_id = $1',
    [clerkUserId]
  );
  return result.rows[0];
}
```

### Docker Compose for Local Development

```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/myapp_development
      - CLERK_PUBLISHABLE_KEY=${CLERK_PUBLISHABLE_KEY}
      - CLERK_SECRET_KEY=${CLERK_SECRET_KEY}
      - STRIPE_SECRET_KEY=${STRIPE_SECRET_KEY}
    depends_on:
      - db
    volumes:
      - .:/app
      - /app/node_modules

  db:
    image: postgres:15-alpine
    ports:
      - "5432:5432"
    environment:
      POSTGRES_DB: myapp_development
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

---

## Additional Stacks

### Auth0 + Stripe + MySQL

Enterprise-grade stack with SAML/SSO support:

```env
# Auth0
AUTH0_DOMAIN=your-tenant.auth0.com
AUTH0_CLIENT_ID=xxxxxxxxxxxxxxxx
AUTH0_CLIENT_SECRET=xxxxxxxxxxxxxxxx
AUTH0_AUDIENCE=https://api.example.com

# Stripe
STRIPE_SECRET_KEY=your_stripe_secret_key_here
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret_here

# MySQL
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_NAME=myapp_production
DATABASE_USER=root
DATABASE_PASSWORD=secretpassword
```

### Supabase Auth + Iyzico + Supabase Storage (Turkish Market)

```env
# Supabase
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_STORAGE_BUCKET=user-uploads

# Iyzico (Turkish payments)
IYZICO_API_KEY=your_api_key
IYZICO_SECRET_KEY=your_secret_key
IYZICO_BASE_URL=https://sandbox-api.iyzipay.com
IYZICO_CALLBACK_URL=https://yourapp.com/payment/callback
```

---

## Testing Your Integrations

### Unit Test Example

```typescript
// tests/unit/auth.test.ts
import { describe, it, expect, vi } from 'vitest';
import { generateTokens, verifyToken } from '../../src/auth/jwt';

describe('JWT Authentication', () => {
  it('should generate valid access token', () => {
    const payload = { userId: '123', email: 'test@example.com' };
    const tokens = generateTokens(payload);

    expect(tokens.accessToken).toBeDefined();
    expect(typeof tokens.accessToken).toBe('string');

    const decoded = verifyToken(tokens.accessToken);
    expect(decoded.userId).toBe(payload.userId);
    expect(decoded.email).toBe(payload.email);
  });

  it('should generate refresh token with different expiry', () => {
    const payload = { userId: '123', email: 'test@example.com' };
    const tokens = generateTokens(payload);

    expect(tokens.refreshToken).toBeDefined();
    expect(tokens.refreshToken).not.toBe(tokens.accessToken);
  });
});
```

### Integration Test Example

```typescript
// tests/integration/stripe.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { stripe } from '../../src/lib/stripe';

describe('Stripe Integration', () => {
  let testCustomerId: string;

  beforeAll(async () => {
    // Create test customer
    const customer = await stripe.customers.create({
      email: 'test@example.com',
      metadata: { test: 'true' },
    });
    testCustomerId = customer.id;
  });

  afterAll(async () => {
    // Cleanup
    await stripe.customers.del(testCustomerId);
  });

  it('should create a payment intent', async () => {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: 2000,
      currency: 'usd',
      customer: testCustomerId,
    });

    expect(paymentIntent.id).toBeDefined();
    expect(paymentIntent.amount).toBe(2000);
    expect(paymentIntent.status).toBe('requires_payment_method');
  });
});
```

---

## Related Documentation

- [Service Catalog](./service-catalog.md)
- [Testing Strategy](./testing-strategy.md)
- [API Testing Tools](./tool-contracts.md)
