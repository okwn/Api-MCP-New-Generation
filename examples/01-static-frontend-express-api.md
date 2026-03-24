# Example 1: Static Frontend + Standalone Express API

**Use Case:** Single-page application (React/Vue/Vanilla) consuming a separate Express API
**Difficulty:** Beginner
**Architecture:** Two separate services - frontend served statically, API as standalone server

---

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐
│   Static Files   │     │   Express API    │
│   (dist/)        │────▶│   :3000          │
│   nginx/cdn      │     │   /api/v1        │
└─────────────────┘     └─────────────────┘
                                │
                                ▼
                         ┌─────────────────┐
                         │   PostgreSQL    │
                         │   :5432         │
                         └─────────────────┘
```

---

## Project Structure

```
my-project/
├── packages/
│   ├── frontend/          # Static HTML/JS/CSS
│   │   ├── dist/
│   │   ├── src/
│   │   └── index.html
│   └── api/               # Express API
│       ├── src/
│       │   ├── routes/
│       │   ├── controllers/
│       │   ├── services/
│       │   ├── middleware/
│       │   └── index.ts
│       ├── tests/
│       ├── package.json
│       └── tsconfig.json
└── package.json           # Workspace root
```

---

## Step 1: Create Frontend Package

```bash
mkdir -p packages/frontend/src
cd packages/frontend

# Create package.json
cat > package.json << 'EOF'
{
  "name": "frontend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0"
  }
}
EOF

# Create index.html
cat > index.html << 'EOF'
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>My App</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
EOF

# Create main.js
cat > src/main.js << 'EOF'
const API_BASE = 'http://localhost:3000/api/v1';

async function fetchUsers() {
  const res = await fetch(`${API_BASE}/users`);
  return res.json();
}

async function createUser(data) {
  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

console.log('Frontend loaded');
EOF
```

---

## Step 2: Create API Package

```bash
cd packages/api

# Create package.json
cat > package.json << 'EOF'
{
  "name": "api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "express": "^4.18.2",
    "zod": "^3.22.4",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "tsx": "^4.6.0",
    "vitest": "^1.1.0"
  }
}
EOF

# Create tsconfig.json
cat > tsconfig.json << 'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
EOF
```

---

## Step 3: API Implementation

```typescript
// src/index.ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from 'dotenv';
import { usersRouter } from './routes/users.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';

config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173'
}));
app.use(express.json());

// Routes
app.use('/health', healthRouter);
app.use('/api/v1/users', usersRouter);

// Error handler
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
```

```typescript
// src/routes/users.ts
import { Router } from 'express';
import { z } from 'zod';

export const usersRouter = Router();

const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email()
});

let users: Array<{ id: string; name: string; email: string }> = [
  { id: '1', name: 'Alice', email: 'alice@example.com' }
];

usersRouter.get('/', (req, res) => {
  res.json({ data: users, count: users.length });
});

usersRouter.get('/:id', (req, res) => {
  const user = users.find(u => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ data: user });
});

usersRouter.post('/', async (req, res) => {
  const result = userSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: result.error.format() });
  }

  const newUser = {
    id: String(Date.now()),
    ...result.data
  };
  users.push(newUser);

  res.status(201).json({ data: newUser });
});

usersRouter.delete('/:id', (req, res) => {
  const index = users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }
  users.splice(index, 1);
  res.status(204).send();
});
```

```typescript
// src/routes/health.ts
import { Router } from 'express';

export const healthRouter = Router();

healthRouter.get('/', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});
```

```typescript
// src/middleware/errorHandler.ts
import { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error('Error:', err.message);

  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
}
```

---

## Step 4: Environment Variables

```bash
# packages/api/.env
NODE_ENV=development
PORT=3000
CORS_ORIGIN=http://localhost:5173
LOG_LEVEL=debug
```

```bash
# packages/api/.env.example
NODE_ENV=development
PORT=3000
CORS_ORIGIN=http://localhost:5173
LOG_LEVEL=info
```

---

## Step 5: Tests

```typescript
// tests/routes/users.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { usersRouter } from '../../src/routes/users.js';

const app = express();
app.use(express.json());
app.use('/users', usersRouter);

describe('Users API', () => {
  describe('GET /users', () => {
    it('should return users list', async () => {
      const res = await request(app).get('/users');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('count');
    });
  });

  describe('POST /users', () => {
    it('should create a new user', async () => {
      const newUser = { name: 'Bob', email: 'bob@example.com' };
      const res = await request(app)
        .post('/users')
        .send(newUser);

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject(newUser);
    });

    it('should reject invalid email', async () => {
      const res = await request(app)
        .post('/users')
        .send({ name: 'Bob', email: 'not-an-email' });

      expect(res.status).toBe(400);
    });
  });
});
```

---

## Step 6: Verification Steps

```bash
# 1. Install dependencies
cd packages/api && npm install
cd ../..

# 2. Start API
cd packages/api && npm run dev

# 3. In another terminal, test health endpoint
curl http://localhost:3000/health
# Expected: {"status":"healthy","timestamp":"...","uptime":...}

# 4. Test users endpoint
curl http://localhost:3000/api/v1/users
# Expected: {"data":[{"id":"1","name":"Alice","email":"alice@example.com"}],"count":1}

# 5. Create a user
curl -X POST http://localhost:3000/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Charlie","email":"charlie@example.com"}'
# Expected: {"data":{"id":"...","name":"Charlie","email":"charlie@example.com"}}

# 6. Run tests
cd packages/api && npm test
```

---

## Common Failures

| Symptom | Cause | Fix |
|---------|-------|-----|
| `CORS error` in browser | CORS_ORIGIN not matching frontend URL | Set CORS_ORIGIN=http://localhost:5173 |
| `Connection refused` | API not running | Run `npm run dev` first |
| `404 on /api/v1/users` | Router mounted wrong | Check app.use('/api/v1/users', usersRouter) |
| `undefined` in response | Missing body parser | Add app.use(express.json()) before routes |
| `500 on POST` | Zod validation failing | Check req.body matches schema |

---

## Integration Map Output

```json
{
  "generatedAt": "2026-03-24T12:00:00.000Z",
  "projectPath": "/path/to/my-project/packages/api",
  "projectType": "express-standalone",
  "localEndpoints": [
    { "path": "/health", "method": "GET", "file": "src/routes/health.ts" },
    { "path": "/api/v1/users", "method": "GET", "file": "src/routes/users.ts" },
    { "path": "/api/v1/users/:id", "method": "GET", "file": "src/routes/users.ts" },
    { "path": "/api/v1/users", "method": "POST", "file": "src/routes/users.ts" },
    { "path": "/api/v1/users/:id", "method": "DELETE", "file": "src/routes/users.ts" }
  ],
  "internalModules": [],
  "externalServices": [],
  "missingIntegrations": ["postgresql", "redis", "S3"],
  "authDependencies": [],
  "storageDependencies": [],
  "databaseDependencies": [],
  "webhookEntrypoints": [],
  "notificationServices": [],
  "envVarGroups": [
    {
      "name": "Server",
      "variables": [
        { "name": "NODE_ENV", "required": false, "sensitive": false },
        { "name": "PORT", "required": false, "sensitive": false },
        { "name": "CORS_ORIGIN", "required": false, "sensitive": false },
        { "name": "LOG_LEVEL", "required": false, "sensitive": false }
      ]
    }
  ],
  "testCoverage": [
    { "integration": "GET /users", "covered": true, "testFiles": ["tests/routes/users.test.ts"] },
    { "integration": "POST /users", "covered": true, "testFiles": ["tests/routes/users.test.ts"] }
  ],
  "risks": [
    {
      "category": "scalability",
      "severity": "medium",
      "title": "In-memory user storage",
      "description": "Users are stored in memory and will be lost on restart",
      "affectedComponents": ["src/routes/users.ts"],
      "mitigation": "Add PostgreSQL or other persistent storage"
    }
  ],
  "rolloutReadiness": {
    "overall": "not-ready",
    "checks": [
      { "name": "Healthcheck configured", "status": "pass" },
      { "name": "Error handler configured", "status": "pass" },
      { "name": "Database configured", "status": "fail", "details": "Using in-memory storage" },
      { "name": "Authentication configured", "status": "fail", "details": "No auth middleware" },
      { "name": "Test coverage > 70%", "status": "warning", "details": "Only route tests" }
    ],
    "blockers": ["Database required for production"]
  }
}
```

---

## Next Steps

1. **Add PostgreSQL** - See Example 3 (Fastify + PostgreSQL)
2. **Add Authentication** - See Example 3 (JWT)
3. **Add File Storage** - See Example 6 (S3)
