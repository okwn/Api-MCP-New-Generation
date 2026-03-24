# Example 3: Fastify API + PostgreSQL + JWT

**Use Case:** Production-ready API with database, authentication, and structured middleware
**Difficulty:** Advanced
**Stack:** Fastify + PostgreSQL + Prisma + JWT + Zod

---

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Fastify API    │────▶│   PostgreSQL     │     │   JWT Auth       │
│   :3000          │     │   :5432         │     │   Bearer token   │
│   /api/v1        │     └─────────────────┘     └─────────────────┘
└─────────────────┘
        │
        ▼
┌─────────────────┐
│   Redis         │  (optional - for sessions)
│   :6379         │
└─────────────────┘
```

---

## Step 1: Initialize Project

```bash
mkdir fastify-api && cd fastify-api

cat > package.json << 'EOF'
{
  "name": "fastify-api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:push": "prisma db push",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "fastify": "^4.25.0",
    "@fastify/cors": "^8.5.0",
    "@fastify/helmet": "^11.1.0",
    "@fastify/jwt": "^8.0.0",
    "@fastify/rate-limit": "^9.1.0",
    "@prisma/client": "^5.8.0",
    "zod": "^3.22.4",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "@types/node": "^20.10.0",
    "prisma": "^5.8.0",
    "tsx": "^4.6.0",
    "vitest": "^1.1.0"
  }
}
EOF

npm install
```

---

## Step 2: Database Setup with Prisma

```bash
# Initialize Prisma
npx prisma init
```

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id        String   @id @default(uuid())
  email     String   @unique
  name      String
  password  String
  role      Role     @default(USER)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  posts Post[]

  @@map("users")
}

model Post {
  id        String   @id @default(uuid())
  title     String
  content   String?
  published Boolean  @default(false)
  authorId  String
  author    User     @relation(fields: [authorId], references: [id])
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@map("posts")
}

enum Role {
  USER
  ADMIN
}
```

```bash
# Create .env
cat > .env << 'EOF'
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://postgres:password@localhost:5432/fastify_api?schema=public"
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:5173"
EOF

# Push schema to database
npx prisma db push
```

---

## Step 3: Fastify Application

```typescript
// src/index.ts
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import { config } from 'dotenv';
import { authRoutes } from './routes/auth.js';
import { userRoutes } from './routes/users.js';
import { postRoutes } from './routes/posts.js';
import { errorHandler } from './plugins/errorHandler.js';
import { prisma } from './plugins/prisma.js';

config();

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

// Plugins
await app.register(cors, {
  origin: process.env.CORS_ORIGIN,
  credentials: true,
});

await app.register(helmet, {
  contentSecurityPolicy: false,
});

await app.register(jwt, {
  secret: process.env.JWT_SECRET!,
});

await app.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute',
});

await app.register(prisma);
await app.register(errorHandler);

// Routes
await app.register(authRoutes, { prefix: '/api/v1/auth' });
await app.register(userRoutes, { prefix: '/api/v1/users' });
await app.register(postRoutes, { prefix: '/api/v1/posts' });

// Health check
app.get('/health', async () => ({
  status: 'healthy',
  timestamp: new Date().toISOString(),
}));

// Graceful shutdown
const gracefulShutdown = async () => {
  await app.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000;
    await app.listen({ port, host: '0.0.0.0' });
    console.log(`Server running on port ${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();

export { app };
```

```typescript
// src/plugins/prisma.ts
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { PrismaClient } from '@prisma/client';

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

export const prismaPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const prisma = new PrismaClient();

  await prisma.$connect();

  fastify.decorate('prisma', prisma);

  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
  });
};

export { prisma } from '@prisma/client';
```

```typescript
// src/plugins/errorHandler.ts
import { FastifyPluginAsync } from 'fastify';
import { ZodError } from 'zod';

export const errorHandler: FastifyPluginAsync = async (fastify) => {
  fastify.setErrorHandler((error, request, reply) => {
    fastify.log.error(error);

    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: error.errors,
      });
    }

    if (error.statusCode === 401) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid or expired token',
      });
    }

    return reply.status(error.statusCode || 500).send({
      error: error.name || 'Internal Server Error',
      message: error.message,
    });
  });
};
```

---

## Step 4: Authentication Routes

```typescript
// src/routes/auth.ts
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcrypt';

const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export const authRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // Register
  app.post('/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);

    const existingUser = await app.prisma.user.findUnique({
      where: { email: body.email },
    });

    if (existingUser) {
      return reply.status(409).send({ error: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(body.password, 10);

    const user = await app.prisma.user.create({
      data: {
        email: body.email,
        name: body.name,
        password: hashedPassword,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    const token = app.jwt.sign({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return reply.status(201).send({ user, token });
  });

  // Login
  app.post('/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);

    const user = await app.prisma.user.findUnique({
      where: { email: body.email },
    });

    if (!user) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(body.password, user.password);

    if (!validPassword) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const token = app.jwt.sign({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return reply.send({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      token,
    });
  });

  // Get current user
  app.get('/me', {
    onRequest: [app.authenticate],
  }, async (request, reply) => {
    return reply.send({ user: request.user });
  });
};

// Extend Fastify types
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      id: string;
      email: string;
      role: string;
    };
    user: {
      id: string;
      email: string;
      role: string;
    };
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: any, reply: any) => Promise<void>;
  }
}
```

```typescript
// src/plugins/auth.ts (add to index.ts)
// Add this after jwt registration:
// app.decorate('authenticate', async (request: any, reply: any) => {
//   try {
//     await request.jwtVerify();
//   } catch (err) {
//     reply.status(401).send({ error: 'Unauthorized' });
//   }
// });
```

---

## Step 5: User & Post Routes

```typescript
// src/routes/users.ts
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
});

export const userRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // Get all users (protected)
  app.get('/', {
    onRequest: [app.authenticate],
  }, async (request, reply) => {
    const users = await app.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });
    return { data: users, count: users.length };
  });

  // Get user by ID (protected)
  app.get('/:id', {
    onRequest: [app.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const user = await app.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        posts: {
          select: {
            id: true,
            title: true,
            published: true,
          },
        },
      },
    });

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return { data: user };
  });

  // Update user (protected, own account or admin)
  app.put('/:id', {
    onRequest: [app.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = userSchema.partial().parse(request.body);

    if (request.user.id !== id && request.user.role !== 'ADMIN') {
      return reply.status(403).send({ error: 'Forbidden' });
    }

    const user = await app.prisma.user.update({
      where: { id },
      data: body,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    return { data: user };
  });
};
```

```typescript
// src/routes/posts.ts
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const createPostSchema = z.object({
  title: z.string().min(1),
  content: z.string().optional(),
  published: z.boolean().default(false),
});

const updatePostSchema = createPostSchema.partial();

export const postRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // Get all published posts (public)
  app.get('/', async (request, reply) => {
    const { page = '1', limit = '10' } = request.query as { page?: string; limit?: string };

    const skip = (Number(page) - 1) * Number(limit);

    const [posts, total] = await Promise.all([
      app.prisma.post.findMany({
        where: { published: true },
        skip,
        take: Number(limit),
        include: {
          author: {
            select: { id: true, name: true },
          },
        },
      }),
      app.prisma.post.count({ where: { published: true } }),
    ]);

    return {
      data: posts,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    };
  });

  // Get user's own posts (protected)
  app.get('/my', {
    onRequest: [app.authenticate],
  }, async (request, reply) => {
    const posts = await app.prisma.post.findMany({
      where: { authorId: request.user.id },
      orderBy: { createdAt: 'desc' },
    });

    return { data: posts };
  });

  // Create post (protected)
  app.post('/', {
    onRequest: [app.authenticate],
  }, async (request, reply) => {
    const body = createPostSchema.parse(request.body);

    const post = await app.prisma.post.create({
      data: {
        ...body,
        authorId: request.user.id,
      },
    });

    return reply.status(201).send({ data: post });
  });

  // Update post (protected, owner only)
  app.put('/:id', {
    onRequest: [app.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = updatePostSchema.parse(request.body);

    const existingPost = await app.prisma.post.findUnique({ where: { id } });

    if (!existingPost) {
      return reply.status(404).send({ error: 'Post not found' });
    }

    if (existingPost.authorId !== request.user.id && request.user.role !== 'ADMIN') {
      return reply.status(403).send({ error: 'Forbidden' });
    }

    const post = await app.prisma.post.update({
      where: { id },
      data: body,
    });

    return { data: post };
  });
};
```

---

## Step 6: Environment Variables

```bash
# .env.example
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://postgres:password@localhost:5432/fastify_api?schema=public"
JWT_SECRET="change-this-to-a-secure-random-string"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:5173"
LOG_LEVEL=info
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW_MS=60000
```

---

## Step 7: Tests

```typescript
// tests/auth.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { authRoutes } from '../src/routes/auth.js';

describe('Auth Routes', () => {
  const app = Fastify();

  beforeAll(async () => {
    await app.register(authRoutes, { prefix: '/auth' });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('should register a new user', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'test@example.com',
          name: 'Test User',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('user');
      expect(body).toHaveProperty('token');
    });

    it('should reject duplicate email', async () => {
      await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'duplicate@example.com',
          name: 'Test User',
          password: 'password123',
        },
      });

      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'duplicate@example.com',
          name: 'Test User 2',
          password: 'password456',
        },
      });

      expect(response.statusCode).toBe(409);
    });

    it('should validate email format', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'not-an-email',
          name: 'Test',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it('should require minimum password length', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'short@example.com',
          name: 'Test',
          password: 'short',
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });
});
```

---

## Step 8: Verification

```bash
# 1. Start PostgreSQL (using Docker)
docker run -d \
  --name postgres \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=fastify_api \
  -p 5432:5432 \
  postgres:15-alpine

# 2. Install dependencies
npm install

# 3. Generate Prisma client
npm run db:generate

# 4. Push schema to database
npm run db:push

# 5. Start development server
npm run dev

# 6. Test health endpoint
curl http://localhost:3000/health

# 7. Register a user
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","name":"Alice","password":"secret123"}'

# 8. Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123"}'

# 9. Create a post (with token)
TOKEN="your-jwt-token"
curl -X POST http://localhost:3000/api/v1/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"title":"My First Post","content":"Hello world","published":true}'

# 10. Get posts (public)
curl http://localhost:3000/api/v1/posts

# 11. Run tests
npm test
```

---

## Common Failures

| Symptom | Cause | Fix |
|---------|-------|-----|
| `PrismaClientInitializationError` | Database not running or wrong URL | Check DATABASE_URL in .env |
| `Invalid token` on protected routes | JWT not properly verified | Check JWT_SECRET matches |
| `404 on routes` | Prefix mismatch | Routes registered with `/api/v1/` prefix |
| `bcrypt hash failed` | Salt rounds issue | Check bcrypt version |
| `Rate limit exceeded` | Too many requests | Adjust rateLimit config or whitelist IP |
| `CORS error` in browser | Origin not allowed | Set correct CORS_ORIGIN |

---

## Integration Map Output

```json
{
  "generatedAt": "2026-03-24T12:00:00.000Z",
  "projectPath": "/path/to/fastify-api",
  "projectType": "fastify-standalone",
  "localEndpoints": [
    { "path": "/health", "method": "GET", "file": "src/index.ts" },
    { "path": "/api/v1/auth/register", "method": "POST", "file": "src/routes/auth.ts" },
    { "path": "/api/v1/auth/login", "method": "POST", "file": "src/routes/auth.ts" },
    { "path": "/api/v1/auth/me", "method": "GET", "file": "src/routes/auth.ts" },
    { "path": "/api/v1/users", "method": "GET", "file": "src/routes/users.ts" },
    { "path": "/api/v1/users/:id", "method": "GET", "file": "src/routes/users.ts" },
    { "path": "/api/v1/users/:id", "method": "PUT", "file": "src/routes/users.ts" },
    { "path": "/api/v1/posts", "method": "GET", "file": "src/routes/posts.ts" },
    { "path": "/api/v1/posts/my", "method": "GET", "file": "src/routes/posts.ts" },
    { "path": "/api/v1/posts", "method": "POST", "file": "src/routes/posts.ts" },
    { "path": "/api/v1/posts/:id", "method": "PUT", "file": "src/routes/posts.ts" }
  ],
  "externalServices": [
    {
      "adapterId": "postgresql",
      "name": "PostgreSQL",
      "category": "database",
      "status": "configured",
      "envVars": ["DATABASE_URL"],
      "files": ["src/plugins/prisma.ts", "prisma/schema.prisma"]
    }
  ],
  "authDependencies": [
    {
      "type": "jwt",
      "middleware": "@fastify/jwt",
      "protectedRoutes": ["/api/v1/users", "/api/v1/posts/my"]
    }
  ],
  "databaseDependencies": [
    {
      "ORM": "Prisma",
      "models": ["User", "Post"]
    }
  ],
  "envVarGroups": [
    {
      "name": "Database",
      "variables": [
        { "name": "DATABASE_URL", "required": true, "sensitive": true }
      ]
    },
    {
      "name": "Authentication",
      "variables": [
        { "name": "JWT_SECRET", "required": true, "sensitive": true },
        { "name": "JWT_EXPIRES_IN", "required": false, "sensitive": false }
      ]
    },
    {
      "name": "Server",
      "variables": [
        { "name": "PORT", "required": false, "sensitive": false },
        { "name": "CORS_ORIGIN", "required": false, "sensitive": false },
        { "name": "LOG_LEVEL", "required": false, "sensitive": false }
      ]
    }
  ],
  "testCoverage": [
    { "integration": "POST /auth/register", "covered": true, "testFiles": ["tests/auth.test.ts"] }
  ],
  "risks": [],
  "rolloutReadiness": {
    "overall": "ready",
    "checks": [
      { "name": "Healthcheck configured", "status": "pass" },
      { "name": "Error handler configured", "status": "pass" },
      { "name": "Database configured", "status": "pass" },
      { "name": "Authentication configured", "status": "pass" },
      { "name": "Rate limiting configured", "status": "pass" }
    ],
    "blockers": []
  }
}
```
