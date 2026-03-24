# Example 4: Supabase-Backed Project

**Use Case:** Full-stack app using Supabase for database, auth, storage, and real-time
**Difficulty:** Intermediate
**Stack:** Express + Supabase + Row Level Security (RLS)

---

## Architecture

```
┌─────────────────┐     ┌─────────────────┐
│   Express API    │────▶│   Supabase      │
│   :3000          │     │   PostgreSQL    │
│                   │     │   Auth (JWT)    │
│                   │     │   Storage       │
│                   │     │   Realtime      │
└─────────────────┘     └─────────────────┘
```

---

## Step 1: Project Setup

```bash
mkdir supabase-app && cd supabase-app

cat > package.json << 'EOF'
{
  "name": "supabase-app",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run",
    "supabase:login": "npx supabase login",
    "supabase:init": "npx supabase init",
    "supabase:start": "npx supabase start",
    "supabase:stop": "npx supabase stop"
  },
  "dependencies": {
    "express": "^4.18.2",
    "@supabase/supabase-js": "^2.39.0",
    "zod": "^3.22.4",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "dotenv": "^16.3.1",
    "jsonwebtoken": "^9.0.2",
    "bcrypt": "^5.1.1"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "@types/jsonwebtoken": "^9.0.5",
    "@types/bcrypt": "^5.0.2",
    "typescript": "^5.3.0",
    "tsx": "^4.6.0",
    "vitest": "^1.1.0"
  }
}
EOF

npm install
```

---

## Step 2: Supabase Setup (Local)

```bash
# Install Supabase CLI
npm install -g supabase

# Initialize Supabase
npx supabase init

# Start local Supabase
npx supabase start

# Shows:
# API URL: http://127.0.0.1:54321
# DB URL: postgresql://postgres:postgres@127.0.0.1:54321/postgres
# Studio URL: http://127.0.0.1:54323
# Inbucket URL: http://127.0.0.1:54324
```

---

## Step 3: Database Schema

```sql
-- supabase/migrations/001_initial_schema.sql

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create profiles table (linked to auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  website TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create posts table
CREATE TABLE public.posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT,
  published BOOLEAN DEFAULT FALSE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create comments table
CREATE TABLE public.comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  content TEXT NOT NULL,
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('posts', 'posts', false);

-- Row Level Security (RLS) Policies

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can read all, update own
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Posts: Public read, authenticated create, author update/delete
CREATE POLICY "Posts are viewable by everyone" ON public.posts
  FOR SELECT USING (published = true OR auth.uid() = author_id);

CREATE POLICY "Authenticated users can create posts" ON public.posts
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authors can update own posts" ON public.posts
  FOR UPDATE USING (auth.uid() = author_id);

CREATE POLICY "Authors can delete own posts" ON public.posts
  FOR DELETE USING (auth.uid() = author_id);

-- Comments: Public read, authenticated create, author update/delete
CREATE POLICY "Comments are viewable by everyone" ON public.comments
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create comments" ON public.comments
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authors can update own comments" ON public.comments
  FOR UPDATE USING (auth.uid() = author_id);

CREATE POLICY "Authors can delete own comments" ON public.comments
  FOR DELETE USING (auth.uid() = author_id);

-- Storage policies
CREATE POLICY "Anyone can upload avatars" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'avatars');

CREATE POLICY "Anyone can view avatars" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Users can update own avatar" ON storage.objects
  FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Functions for auto-creating profile
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for auto-creating profile
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

---

## Step 4: Express Application

```typescript
// src/index.ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { authRouter } from './routes/auth.js';
import { postsRouter } from './routes/posts.js';
import { profilesRouter } from './routes/profiles.js';
import { storageRouter } from './routes/storage.js';

config();

const app = express();
const PORT = process.env.PORT || 3000;

// Supabase clients
export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      persistSession: false,
    },
  }
);

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN,
  credentials: true,
}));
app.use(express.json());

// Routes
app.use('/auth', authRouter);
app.use('/posts', postsRouter);
app.use('/profiles', profilesRouter);
app.use('/storage', storageRouter);

// Health check
app.get('/health', async (req, res) => {
  const { data, error } = await supabase.from('profiles').select('id').limit(1);
  res.json({
    status: error ? 'degraded' : 'healthy',
    database: error ? error.message : 'connected',
    timestamp: new Date().toISOString(),
  });
});

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
```

```typescript
// src/routes/auth.ts
import { Router } from 'express';
import { z } from 'zod';
import { supabase, supabaseAdmin } from '../index.js';
import bcrypt from 'bcrypt';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  username: z.string().min(3).regex(/^[a-zA-Z0-9_]+$/),
  fullName: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

// Register (creates auth user + profile via trigger)
authRouter.post('/register', async (req, res) => {
  try {
    const body = registerSchema.parse(req.body);

    // Create auth user
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: {
        username: body.username,
        full_name: body.fullName,
      },
    });

    if (authError) {
      return res.status(400).json({ error: authError.message });
    }

    // Profile is auto-created by trigger
    return res.status(201).json({
      user: {
        id: authUser.user.id,
        email: authUser.user.email,
        username: body.username,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Register error:', error);
    return res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
authRouter.post('/login', async (req, res) => {
  try {
    const body = loginSchema.parse(req.body);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });

    if (error) {
      return res.status(401).json({ error: error.message });
    }

    return res.json({
      user: data.user,
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_in: data.session.expires_in,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    return res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user
authRouter.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.slice(7);

  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  // Fetch profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  return res.json({ user: { ...user, profile } });
});
```

```typescript
// src/routes/posts.ts
import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../index.js';

export const postsRouter = Router();

const createPostSchema = z.object({
  title: z.string().min(1),
  content: z.string().optional(),
  published: z.boolean().default(false),
});

// Get all published posts
postsRouter.get('/', async (req, res) => {
  const { page = '1', limit = '10' } = req.query;

  const from = (Number(page) - 1) * Number(limit);

  const { data: posts, error, count } = await supabase
    .from('posts')
    .select(`
      *,
      author:profiles(id, username, avatar_url)
    `, { count: 'exact' })
    .eq('published', true)
    .range(from, from + Number(limit) - 1)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({
    data: posts,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
    },
  });
});

// Get my posts (protected)
postsRouter.get('/my', async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.slice(7);
  const { data: { user } } = await supabase.auth.getUser(token);

  if (!user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const { data: posts, error } = await supabase
    .from('posts')
    .select('*')
    .eq('author_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ data: posts });
});

// Create post (protected)
postsRouter.post('/', async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.slice(7);
  const { data: { user } } = await supabase.auth.getUser(token);

  if (!user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const body = createPostSchema.parse(req.body);

  const { data: post, error } = await supabase
    .from('posts')
    .insert({
      ...body,
      author_id: user.id,
    })
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(201).json({ data: post });
});
```

```typescript
// src/routes/profiles.ts
import { Router } from 'express';
import { supabase } from '../index.js';

export const profilesRouter = Router();

// Get profile by username (public)
profilesRouter.get('/:username', async (req, res) => {
  const { username } = req.params;

  const { data: profile, error } = await supabase
    .from('profiles')
    .select(`
      id,
      username,
      full_name,
      avatar_url,
      website,
      created_at
    `)
    .eq('username', username)
    .single();

  if (error || !profile) {
    return res.status(404).json({ error: 'Profile not found' });
  }

  // Get post count
  const { count } = await supabase
    .from('posts')
    .select('id', { count: 'exact' })
    .eq('author_id', profile.id)
    .eq('published', true);

  return res.json({
    data: {
      ...profile,
      post_count: count || 0,
    },
  });
});

// Update profile (protected)
profilesRouter.put('/me', async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.slice(7);
  const { data: { user } } = await supabase.auth.getUser(token);

  if (!user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const { full_name, website, avatar_url } = req.body;

  const { data: profile, error } = await supabase
    .from('profiles')
    .update({
      full_name,
      website,
      avatar_url,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ data: profile });
});
```

```typescript
// src/routes/storage.ts
import { Router } from 'express';
import { supabase, supabaseAdmin } from '../index.js';

export const storageRouter = Router();

// Upload avatar (protected)
storageRouter.post('/avatars', async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.slice(7);
  const { data: { user } } = await supabase.auth.getUser(token);

  if (!user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  if (!req.body || !req.body.file || !req.body.filename) {
    return res.status(400).json({ error: 'Missing file or filename' });
  }

  const { file, filename } = req.body;
  const ext = filename.split('.').pop();
  const path = `${user.id}/avatar.${ext}`;

  // Upload to Supabase Storage
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, Buffer.from(file, 'base64'), {
      contentType: `image/${ext}`,
      upsert: true,
    });

  if (uploadError) {
    return res.status(500).json({ error: uploadError.message });
  }

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('avatars')
    .getPublicUrl(path);

  // Update profile with avatar URL
  await supabase
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', user.id);

  return res.status(201).json({ data: { url: publicUrl } });
});
```

---

## Step 5: Environment Variables

```bash
# .env
SUPABASE_URL="http://127.0.0.1:54321"
SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
CORS_ORIGIN="http://localhost:5173"
PORT=3000
```

```bash
# .env.example
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl..."
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
CORS_ORIGIN="http://localhost:5173"
PORT=3000
```

---

## Step 6: Verification

```bash
# 1. Start Supabase (if using local)
npx supabase start

# 2. Apply migrations
npx supabase db push

# 3. Start API
npm run dev

# 4. Test health
curl http://localhost:3000/health

# 5. Register
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123","username":"alice"}'

# 6. Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123"}'

# 7. Create post (with token)
TOKEN="..."
curl -X POST http://localhost:3000/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"title":"My Post","content":"Hello","published":true}'

# 8. Get posts
curl http://localhost:3000/posts
```

---

## Common Failures

| Symptom | Cause | Fix |
|---------|-------|-----|
| `JWT parse error` | Wrong or expired token | Re-login to get fresh token |
| `426 Upgrade Required` | Auth on anon key doesn't support RLS | Use service role key for admin operations |
| `Duplicate key` | Profile already exists for user | Check trigger is working |
| `Storage bucket not found` | Bucket not created | Run storage bucket INSERT |
| `RLS policy denied` | User not authenticated | Include Authorization header |
| `Invalid URL` | SUPABASE_URL wrong | Check .env or local vs production |

---

## Integration Map Output

```json
{
  "generatedAt": "2026-03-24T12:00:00.000Z",
  "projectPath": "/path/to/supabase-app",
  "projectType": "express-supabase",
  "localEndpoints": [
    { "path": "/health", "method": "GET" },
    { "path": "/auth/register", "method": "POST" },
    { "path": "/auth/login", "method": "POST" },
    { "path": "/auth/me", "method": "GET" },
    { "path": "/posts", "method": "GET" },
    { "path": "/posts/my", "method": "GET" },
    { "path": "/posts", "method": "POST" },
    { "path": "/profiles/:username", "method": "GET" },
    { "path": "/profiles/me", "method": "PUT" },
    { "path": "/storage/avatars", "method": "POST" }
  ],
  "externalServices": [
    {
      "adapterId": "supabase",
      "name": "Supabase",
      "category": "database",
      "status": "configured",
      "envVars": ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"],
      "features": ["PostgreSQL", "Auth", "Storage", "Realtime"]
    }
  ],
  "authDependencies": [
    {
      "type": "supabase-auth",
      "provider": "Supabase Auth",
      "jwt_verification": true
    }
  ],
  "databaseDependencies": [
    {
      "type": "PostgreSQL via Supabase",
      "rls": true,
      "tables": ["profiles", "posts", "comments"]
    }
  ],
  "storageDependencies": [
    {
      "bucket": "avatars",
      "public": true
    },
    {
      "bucket": "posts",
      "public": false
    }
  ]
}
```

---

## Next Steps

1. **Add Real-time Subscriptions** - Subscribe to new posts
2. **Add Email Templates** - Use Supabase Edge Functions
3. **Add Stripe Payments** - See Example 5
