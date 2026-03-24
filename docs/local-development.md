# Local Development Guide

This guide explains how to use the `api-mcp-new-generation` MCP server for local API service development.

## Table of Contents

1. [Creating an API Service](#creating-an-api-service)
2. [Generating Environment Templates](#generating-environment-templates)
3. [Running the Local API](#running-the-local-api)
4. [Manual Startup](#manual-startup)
5. [Common Startup Failures](#common-startup-failures)
6. [Debugging Tips](#debugging-tips)

---

## Creating an API Service

Use the `create_api_service` tool to scaffold a new API service:

```json
{
  "name": "create_api_service",
  "arguments": {
    "projectPath": "/path/to/your/project",
    "template": "express",
    "name": "my-api",
    "port": 3000,
    "generateOpenApi": true,
    "apiVersion": "/api/v1"
  }
}
```

### Supported Templates

| Template | Framework | Best For |
|---------|-----------|----------|
| `express` | Express.js | General-purpose APIs, familiar ecosystem |
| `fastify` | Fastify | High-performance, schema-first APIs |
| `hono` | Hono | Lightweight, edge-ready APIs |

### Generated Structure

```
src/
├── config/
│   └── index.ts          # Environment configuration
├── controllers/
│   ├── health.ts         # Health check controller
│   ├── status.ts         # Status endpoint controller
│   └── echo.ts           # Echo endpoint controller
├── middleware/
│   └── index.ts          # Error handling middleware
├── routes/
│   ├── index.ts          # Route aggregation
│   ├── health.ts          # Health routes
│   └── v1.ts             # Versioned API routes
├── schemas/
│   ├── common.ts          # Shared Zod schemas
│   └── echo.ts            # Echo endpoint schemas
├── services/
│   └── health.ts          # Health check service
├── app.ts                 # Application setup
└── index.ts               # Server entry point
```

### Default Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Liveness probe |
| GET | `/ready` | Readiness probe |
| GET | `/api/v1/status` | API status |
| POST | `/api/v1/echo` | Echo request body |

### Middleware Included

- **Request Logging** - Morgan (Express) / Hono logger
- **Error Handling** - Centralized error handler
- **CORS** - Cross-origin resource sharing
- **Body Parsing** - JSON request body parsing

---

## Generating Environment Templates

Use `generate_env_template` to create environment files:

```json
{
  "name": "generate_env_template",
  "arguments": {
    "projectPath": "/path/to/your/project",
    "serviceName": "my-api",
    "port": 3000,
    "generateAll": false
  }
}
```

### Generated Files

| File | Description |
|------|-------------|
| `.env` | Local development (always generated) |
| `.env.test` | Test environment (always generated) |
| `.env.staging` | Staging environment (when `generateAll: true`) |
| `.env.production` | Production environment (when `generateAll: true`) |
| `.env.example` | Template with all variables documented |

### Environment Variables

#### Required Variables

| Variable | Description |
|----------|-------------|
| `NODE_ENV` | Environment: `development`, `test`, `staging`, `production` |
| `PORT` | Server port number |

#### Optional Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `LOG_LEVEL` | `info` | Logging level |
| `CORS_ORIGIN` | `*` | CORS allowed origin |
| `API_KEY` | - | API authentication key |
| `DATABASE_URL` | - | Database connection string |
| `EXTERNAL_SERVICE_URL` | - | External API URL |
| `RATE_LIMIT_REQUESTS` | `100` | Max requests per window |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window (ms) |

---

## Running the Local API

### Using MCP Tool

```json
{
  "name": "run_local_api",
  "arguments": {
    "projectPath": "/path/to/your/project",
    "port": 3000,
    "command": "npm",
    "script": "dev"
  }
}
```

### Response Format

The tool returns a structured result with:

- **pid** - Process ID
- **port** - Server port
- **reachable** - Whether endpoints respond
- **endpoints** - Smoke test results per endpoint
- **logs** - Server output (last 100 lines)
- **errors** - Error messages (last 20 lines)
- **reachableUrls** - List of responding endpoints
- **failedEndpoints** - List of non-responding endpoints

### Stopping the Server

```json
{
  "name": "stop_local_api",
  "arguments": {}
}
```

### Checking Status

```json
{
  "name": "get_local_api_status",
  "arguments": {}
}
```

---

## Manual Startup

After generating an API service:

### 1. Install Dependencies

```bash
cd /path/to/your/project
npm install
# or
pnpm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your values
```

### 3. Start Development Server

```bash
npm run dev
# or
pnpm dev
```

### 4. Verify Server is Running

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "checks": {
    "memory": true,
    "uptime": true
  }
}
```

### 5. Test API Endpoints

```bash
# Health check
curl http://localhost:3000/health

# Readiness
curl http://localhost:3000/ready

# Status endpoint
curl http://localhost:3000/api/v1/status

# Echo endpoint
curl -X POST http://localhost:3000/api/v1/echo \
  -H "Content-Type: application/json" \
  -d '{"message": "hello"}'
```

---

## Common Startup Failures

### Port Already in Use

```
Error: listen EADDRINUSE :::3000
```

**Solution:**
1. Find the process using the port:
   ```bash
   # Linux/Mac
   lsof -i :3000

   # Windows
   netstat -ano | findstr :3000
   ```
2. Kill the process or use a different port in `.env`

### Module Not Found

```
Error: Cannot find module './routes'
```

**Solution:**
1. Ensure you're in the project root directory
2. Run `npm install` to install dependencies
3. Check TypeScript compilation: `npm run typecheck`

### TypeScript Compilation Errors

```
TSError: ⨯ Unable to compile TypeScript
```

**Solution:**
1. Check `tsconfig.json` is present
2. Verify all `.ts` files have valid syntax
3. Run `npx tsc --noEmit` to see detailed errors

### Permission Denied

```
Error: spawn npm ENOENT
```

**Solution:**
1. Ensure npm is installed and in PATH
2. Try running with elevated permissions (not recommended for development)

### Connection Refused

```
Error: connect ECONNREFUSED localhost:3000
```

**Solution:**
1. Server may have crashed - check logs
2. Port may have changed - verify in `.env`
3. Firewall may be blocking - check firewall rules

### Dependencies Installation Fails

```
npm ERR! Failed to install dependencies
```

**Solution:**
1. Clear npm cache: `npm cache clean --force`
2. Delete `node_modules` and `package-lock.json`
3. Try again: `rm -rf node_modules package-lock.json && npm install`

---

## Debugging Tips

### Enable Verbose Logging

Set `LOG_LEVEL=debug` in `.env` for detailed output:

```bash
LOG_LEVEL=debug npm run dev
```

### Check Server Logs

The MCP tool returns logs in the response. For manual debugging, server output includes:

- Incoming requests with method and URL
- Response status codes
- Error stack traces

### Inspect Process

```bash
# View running Node processes
ps aux | grep node

# Check memory usage
node -e "console.log(process.memoryUsage())"
```

### Test API with curl

Use detailed curl output:
```bash
curl -v http://localhost:3000/health
```

### Common curl Flags

| Flag | Description |
|------|-------------|
| `-v` | Verbose output |
| `-X METHOD` | Specify HTTP method |
| `-H` | Add header |
| `-d DATA` | Send request body |
| `-i` | Include response headers |

### Verify JSON Responses

```bash
curl http://localhost:3000/api/v1/status | jq .
```

### Check OpenAPI Spec

If generated, view at:
```
http://localhost:3000/docs/openapi.json
```

Or use Swagger UI to visualize at:
```
https://petstore.swagger.io/
```
Paste your OpenAPI JSON URL to view.

---

## Next Steps

1. **Add Your Endpoints** - Create new routes in `src/routes/`
2. **Add Business Logic** - Implement services in `src/services/`
3. **Add Validation** - Define Zod schemas in `src/schemas/`
4. **Write Tests** - Add tests in `tests/` directory
5. **Generate Documentation** - Use `generate_openapi_stub` tool

---

## Getting Help

If you encounter issues:

1. Check the server logs for error details
2. Verify your `.env` configuration
3. Ensure all dependencies are installed
4. Run `npm run typecheck` to catch TypeScript errors
5. Check the [architecture documentation](./architecture.md) for system details
