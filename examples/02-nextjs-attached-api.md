# Example 2: Next.js App + Attached API Service

**Use Case:** Existing Next.js application (App Router) that needs API endpoints
**Difficulty:** Intermediate
**Architecture:** API routes colocated in Next.js `src/app/api/` OR standalone API in monorepo

---

## Architecture Options

### Option A: Colocated API Routes (Simpler)

```
my-nextjs-app/
├── src/
│   ├── app/
│   │   ├── api/              # API routes inside Next.js
│   │   │   └── users/
│   │   │       └── route.ts
│   │   ├── page.tsx
│   │   └── layout.tsx
│   └── lib/
│       └── db.ts
├── package.json
└── .env.local
```

### Option B: Monorepo with Attached API (Recommended for Complex APIs)

```
my-project/
├── apps/
│   ├── web/                 # Next.js frontend
│   │   ├── src/app/
│   │   └── package.json
│   └── api/                 # Standalone Express/Fastify
│       ├── src/
│       └── package.json
├── packages/
│   └── shared/              # Shared types
├── package.json             # Workspace root
└── turbo.json
```

---

## Option A: Colocated API Routes (Next.js App Router)

### Step 1: Create Next.js Project

```bash
npx create-next-app@latest my-nextjs-app --typescript --app --src-dir --no-tailwind --import-alias "@/*"
cd my-nextjs-app
```

### Step 2: Add Database Connection

```typescript
// src/lib/db.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

```typescript
// src/lib/prisma.ts (alternative without Prisma)
import { sql } from '@vercel/postgres';

export async function query(text: string, params?: unknown[]) {
  const result = await sql(text, params);
  return result;
}
```

### Step 3: Create API Route

```typescript
// src/app/api/users/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
});

export async function GET(request: NextRequest) {
  try {
    // Example: Fetch from database
    const users = [
      { id: '1', name: 'Alice', email: 'alice@example.com' },
    ];

    return NextResponse.json({ data: users });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = userSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.format() },
        { status: 400 }
      );
    }

    // Create user in database
    const newUser = {
      id: crypto.randomUUID(),
      ...result.data,
    };

    return NextResponse.json({ data: newUser }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create user' },
      { status: 500 }
    );
  }
}
```

### Step 4: Environment Variables

```bash
# .env.local
DATABASE_URL="postgresql://user:password@localhost:5432/mydb"
NODE_ENV=development
```

### Step 5: Frontend Client

```typescript
// src/lib/api-client.ts
const API_BASE = '/api';

export async function fetchUsers() {
  const res = await fetch(`${API_BASE}/users`);
  return res.json();
}

export async function createUser(data: { name: string; email: string }) {
  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return res.json();
}
```

---

## Option B: Monorepo with Attached API

### Step 1: Initialize Workspace

```bash
mkdir my-monorepo && cd my-monorepo

cat > package.json << 'EOF'
{
  "name": "my-monorepo",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "test": "turbo test"
  }
}
EOF

cat > turbo.json << 'EOF'
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": { "dependsOn": ["^build"] },
    "dev": { "cache": false, "persistent": true },
    "test": { "dependsOn": ["build"] }
  }
}
EOF

npm install -g turbo
```

### Step 2: Create Next.js App

```bash
mkdir -p apps/web
cd apps/web

cat > package.json << 'EOF'
{
  "name": "web",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "^14.1.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "@types/react": "^18.2.0",
    "typescript": "^5.3.0"
  }
}
EOF

mkdir -p src/app
cat > src/app/page.tsx << 'EOF'
export default function Home() {
  return (
    <main>
      <h1>My Next.js App</h1>
      <p>Connected to API: {process.env.NEXT_PUBLIC_API_URL}</p>
    </main>
  );
}
EOF

cat > .env.local << 'EOF'
NEXT_PUBLIC_API_URL=http://localhost:3001
API_URL=http://localhost:3001
EOF
```

### Step 3: Create Express API

```bash
mkdir -p apps/api/src/{routes,middleware,services}
cd apps/api

cat > package.json << 'EOF'
{
  "name": "api",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "zod": "^3.22.4",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "tsx": "^4.6.0",
    "typescript": "^5.3.0"
  }
}
EOF

cat > tsconfig.json << 'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true
  }
}
EOF

cat > src/index.ts << 'EOF'
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from 'dotenv';
import { usersRouter } from './routes/users.js';
import { itemsRouter } from './routes/items.js';

config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000'
}));
app.use(express.json());

app.use('/users', usersRouter);
app.use('/items', itemsRouter);

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
EOF

cat > src/routes/users.ts << 'EOF'
import { Router } from 'express';
import { z } from 'zod';

export const usersRouter = Router();

const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
});

let users: Array<{ id: string; name: string; email: string }> = [
  { id: '1', name: 'Alice', email: 'alice@example.com' }
];

usersRouter.get('/', (req, res) => {
  res.json({ data: users });
});

usersRouter.post('/', (req, res) => {
  const result = userSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: result.error.format() });
  }
  const newUser = { id: String(Date.now()), ...result.data };
  users.push(newUser);
  res.status(201).json({ data: newUser });
});
EOF

cat > src/routes/items.ts << 'EOF'
import { Router } from 'express';

export const itemsRouter = Router();

let items: Array<{ id: string; name: string }> = [
  { id: '1', name: 'Item 1' }
];

itemsRouter.get('/', (req, res) => {
  res.json({ data: items });
});
EOF
```

### Step 4: Install and Run

```bash
# From monorepo root
npm install

# Run both apps
npm run dev

# API available at http://localhost:3001
# Next.js available at http://localhost:3000
```

---

## Integration Map Output (Monorepo)

```json
{
  "generatedAt": "2026-03-24T12:00:00.000Z",
  "projectPath": "/path/to/my-monorepo",
  "projectType": "monorepo",
  "localEndpoints": [
    {
      "path": "/users",
      "method": "GET",
      "file": "apps/api/src/routes/users.ts"
    },
    {
      "path": "/users",
      "method": "POST",
      "file": "apps/api/src/routes/users.ts"
    },
    {
      "path": "/items",
      "method": "GET",
      "file": "apps/api/src/routes/items.ts"
    }
  ],
  "internalModules": [],
  "externalServices": [],
  "missingIntegrations": ["postgresql", "redis"],
  "authDependencies": [],
  "storageDependencies": [],
  "databaseDependencies": [],
  "webhookEntrypoints": [],
  "notificationServices": [],
  "envVarGroups": [
    {
      "name": "API Server",
      "variables": [
        { "name": "PORT", "required": false, "sensitive": false },
        { "name": "CORS_ORIGIN", "required": false, "sensitive": false }
      ]
    }
  ],
  "testCoverage": [],
  "risks": [
    {
      "category": "scalability",
      "severity": "medium",
      "title": "In-memory storage",
      "description": "Data stored in memory will be lost on restart",
      "affectedComponents": ["apps/api/src/routes/users.ts"]
    }
  ]
}
```

---

## Common Failures

| Symptom | Cause | Fix |
|---------|-------|-----|
| `401 Unauthorized` in Next.js API | Using `app router` without proper auth | Use middleware for auth |
| `CORS error` | API and frontend on different ports | Set CORS_ORIGIN in API |
| Vercel `sql is not defined` | Vercel Postgres import issue | Check @vercel/postgres installation |
| `module not found` in turbo | Cache issue | Run `turbo clean` |
| `NEXT_PUBLIC` exposed | Env var leaked to client | Only use for non-sensitive vars |

---

## When to Use Which Option

| Scenario | Recommended Approach |
|----------|---------------------|
| Simple CRUD, small API | Option A (Colocated) |
| Heavy computation, complex business logic | Option B (Monorepo) |
| Team separation | Option B (Monorepo) |
| Serverless deployment (Vercel) | Option A (Colocated) |
| Microservices needed | Option B (Monorepo) |

---

## Next Steps

1. **Add Authentication** - NextAuth.js or Clerk
2. **Add Database** - PostgreSQL with Prisma
3. **Add File Storage** - Vercel Blob or S3
