# Examples Index

This directory contains complete, runnable examples for `api-mcp-new-generation`.

## Examples

| # | Example | Difficulty | Stack | Status |
|---|---------|------------|-------|--------|
| 1 | [Static Frontend + Express API](01-static-frontend-express-api.md) | Beginner | Express, React | **Runnable** |
| 2 | [Next.js + Attached API](02-nextjs-attached-api.md) | Intermediate | Next.js, Express, Monorepo | **Runnable** |
| 3 | [Fastify + PostgreSQL + JWT](03-fastify-postgres-jwt.md) | Advanced | Fastify, PostgreSQL, JWT, Prisma | **Runnable** |
| 4 | [Supabase Backend](04-supabase-backend.md) | Intermediate | Express, Supabase, RLS | **Runnable** |
| 5 | [Stripe Webhook API](05-stripe-webhook-api.md) | Advanced | Express, Stripe, Webhooks | **Runnable** |
| 6 | [S3 File Upload API](06-s3-file-upload-api.md) | Intermediate | Express, AWS S3, Presigned URLs | **Runnable** |

---

## Quick Start

Each example follows this pattern:

```bash
# Navigate to example directory
cd examples/01-static-frontend-express-api

# Follow the setup instructions in the file
# ...
```

---

## Example Dependencies

Some examples require external services:

| Example | Required Services |
|---------|------------------|
| 1 | None (in-memory storage) |
| 2 | None (in-memory) |
| 3 | PostgreSQL 15+ |
| 4 | Supabase (local or cloud) |
| 5 | Stripe account (test mode) |
| 6 | AWS S3 bucket |

---

## Environment Setup

Most examples use a `.env` file. See each example for specific variables.

Common variables across examples:

```bash
NODE_ENV=development
PORT=3000
LOG_LEVEL=debug
```

---

## Running Tests

Each example includes tests. Run with:

```bash
npm install
npm run dev    # Start development server
npm test       # Run tests
```

---

## Integration with api-mcp-new-generation

These examples can be analyzed by `generate_api_integration_map`:

```bash
# Analyze any example project
npx api-mcp generate_api_integration_map \
  --projectPath="./examples/03-fastify-postgres-jwt" \
  --outputFormat="markdown"
```

This produces an integration map showing:
- All endpoints
- External services
- Environment variables
- Test coverage
- Risks and readiness
