# Architecture Document

## Overview

This document describes the architecture of the API MCP Server, a production-grade Model Context Protocol implementation for API service management.

## MCP Entry Point

### Server Initialization (`src/server/index.ts`)

The server entry point bootstraps the MCP SDK and registers all handlers via a centralized Registry system:

```typescript
const server = new Server(
  { name: "api-mcp-new-generation", version: "1.0.0" },
  { capabilities: { tools: {}, prompts: {}, resources: {} } }
);
```

The server:
1. Creates an MCP server instance with defined capabilities
2. Initializes the RegistryManager with all tool, prompt, and resource registrars
3. Registers all components via `registryManager.registerAll(server)`
4. Connects via STDIO transport (standard for MCP)
5. Runs startup validation via HealthValidator
6. Logs startup and operational events

## Registry System (`src/core/registry.ts`)

The Registry system provides a typed registration system ensuring every tool, prompt, and resource is declared in one place.

### Contract Schemas

```typescript
// Tool Contract
interface ToolContract {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

// Prompt Contract
interface PromptContract {
  name: string;
  description: string;
  arguments?: Array<{
    name: string;
    description: string;
    required?: boolean;
  }>;
}

// Resource Contract
interface ResourceContract {
  uri: string;
  name: string;
  description: string;
  mimeType?: string;
}

// Resource Template Contract
interface ResourceTemplateContract {
  uriTemplate: string;
  name: string;
  description: string;
  mimeType?: string;
}
```

### Registrar Interfaces

```typescript
interface ToolRegistrar {
  register(server: Server): void;
  getContract(): ToolContract[];
}

interface PromptRegistrar {
  register(server: Server): void;
  getContract(): PromptContract[];
}

interface ResourceRegistrar {
  register(server: Server): void;
  getContract(): ResourceContract[];
  registerTemplates?(server: Server): void;
  getTemplateContract?(): ResourceTemplateContract[];
}
```

### RegistryManager

The RegistryManager singleton tracks all registered components:

```typescript
class RegistryManager {
  registerToolRegistrar(registrar: ToolRegistrar): void;
  registerPromptRegistrar(registrar: PromptRegistrar): void;
  registerResourceRegistrar(registrar: ResourceRegistrar): void;
  registerAll(server: Server): void;
  getDiagnostics(): Diagnostics;
}
```

## Tool Registration System

### Pattern

Each tool module follows a consistent registration pattern with dual responsibility:

1. **Tool Registration** - via registrar interface in server initialization
2. **Tool Implementation** - in individual tool files

```typescript
// In src/server/index.ts - declare the contract
{
  name: 'test_endpoint',
  description: 'Test an API endpoint by making an HTTP request',
  inputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'The URL to test' },
      method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
      // ...
    },
    required: ['url'],
  },
}

// In src/tools/api-testing.ts - implement the logic
export function registerApiTestingTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools: [...] };
  });
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    // Handle tool calls
  });
}
```

### Available Tools

| Module | Purpose | Tools |
|--------|---------|-------|
| `api-testing` | HTTP request execution | `test_endpoint`, `test_batch_endpoints` |
| `project-integration` | API project config | `create_project_config`, `get_project_config`, `list_projects`, `generate_template_project`, `delete_project` |
| `external-services` | External API management | `connect_external_service`, `test_connection`, `list_connections`, `disconnect_service` |
| `integration-mapping` | Data transformation | `create_integration_mapping`, `get_integration_mapping`, `list_mappings`, `apply_mapping`, `delete_mapping` |
| `diagnostics` | Server diagnostics | `server_health`, `server_diagnostics`, `detect_project`, `run_process` |

### Tool Handler Chain

1. **ListToolsRequest** → RegistryManager returns array of tool definitions
2. **CallToolRequest** → Dispatched to specific tool handler based on `name`

## Prompt Registration

Prompts are registered via `ListPromptsRequestSchema`:

```typescript
{
  name: "api_test_workflow",
  description: "Step-by-step workflow for testing a new API endpoint",
  arguments: [
    { name: "endpoint_url", description: "The URL of the endpoint to test", required: true },
    { name: "method", description: "HTTP method", required: false },
  ],
}
```

### Available Prompts

- `api_test_workflow` - Step-by-step endpoint testing
- `integration_setup` - New API integration onboarding
- `external_service_diagnostic` - Connectivity troubleshooting

## Resource Registration

### Static Resources

Simple URI-addressable content:

```typescript
{
  uri: "api://docs/getting-started",
  name: "Getting Started",
  description: "Getting started guide",
  mimeType: "text/markdown"
}
```

### Resource Templates

Dynamic resources with URI templates:

```typescript
{
  uriTemplate: "api://project/{projectName}",
  name: "Project Details",
  description: "Get details for a specific API project",
  mimeType: "application/json"
}
```

### Available Resources

- `api://docs/*` - Documentation content
- `api://projects` - List configured projects
- `api://connections` - List external connections
- `api://mappings` - List integration mappings
- `api://processes` - Running processes
- `api://health` - Server health status

## Health & Validation System (`src/core/validation.ts`)

### HealthValidator

Performs startup validation checks:

1. **Required Environment Variables** - MCP_SERVER_NAME, MCP_SERVER_HOST
2. **Temp Workspace** - Verifies writable temp directory
3. **Node Compatibility** - Checks minimum Node.js v20 requirement
4. **Adapter Registration** - Verifies adapters are properly registered

### HealthValidationResult

```typescript
interface HealthValidationResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  checks: {
    requiredEnvVars: ValidationCheck[];
    tempWorkspace: ValidationCheck[];
    nodeCompatibility: ValidationCheck[];
    adapterRegistration: ValidationCheck[];
  };
  adapters: AdapterValidation[];
  uptime: number;
  warnings: string[];
}
```

## Diagnostics Mode

Returns comprehensive server state:

```typescript
interface DiagnosticsResult {
  status: 'ok' | 'warning' | 'error';
  timestamp: string;
  loadedTools: ToolContract[];
  loadedPrompts: PromptContract[];
  loadedResources: ResourceContract[];
  loadedResourceTemplates: ResourceTemplateContract[];
  missingOptionalIntegrations: Array<{
    name: string;
    reason: string;
    suggestion: string;
  }>;
  serverMetrics: {
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    platform: string;
  };
}
```

## Project Detector (`src/core/project-detector.ts`)

Inspects a target workspace to identify project characteristics:

```typescript
interface DetectedProject {
  type: 'node' | 'express' | 'fastify' | 'nextjs' | 'frontend' | 'api-ready';
  confidence: number;
  indicators: string[];
  hasTypeScript: boolean;
  hasESLint: boolean;
  hasTests: boolean;
  frameworks: string[];
  buildTool?: 'webpack' | 'vite' | 'rollup' | 'esbuild' | 'tsc';
  packageManager?: 'npm' | 'pnpm' | 'yarn';
  scripts: Record<string, string>;
  entryPoints: string[];
}
```

Detection process:
1. Reads `package.json` for dependencies and scripts
2. Checks for `tsconfig.json` (TypeScript)
3. Checks for ESLint configuration
4. Identifies frameworks (Express, Fastify, Next.js, React, etc.)
5. Identifies build tools (Vite, Webpack, etc.)
6. Detects package manager from lock files
7. Finds entry points (`src/index.ts`, etc.)
8. Generates recommendations based on findings

## Process Runner (`src/core/process-runner.ts`)

Safely executes external commands with structured output:

```typescript
interface ProcessResult {
  status: 'success' | 'error';
  data: {
    exitCode: number | null;
    stdout: string;
    stderr: string;
    duration: number;
    command: string;
    args: string[];
    workingDirectory: string;
  };
  actions: Action[];
}
```

Methods:
- `run(command, args, options)` - Generic command runner
- `runNpmScript(scriptName, options)` - Run npm scripts
- `runPnpmScript(scriptName, options)` - Run pnpm scripts
- `runNode(scriptPath, args, options)` - Run Node scripts
- `runTest(framework, options)` - Run tests (vitest, jest, mocha, tap)
- `detectAndRunTest(workspacePath, options)` - Auto-detect framework and run tests

Features:
- Process timeout handling
- Environment variable injection
- Working directory control
- Running process tracking
- Graceful shutdown via `killAll()`

## Structured Results (`src/core/results.ts`)

All tool outputs use a consistent structured format:

```typescript
interface StructuredResult {
  status: 'success' | 'error' | 'warning' | 'partial';
  message?: string;
  data?: Record<string, unknown>;
  actions?: Action[];
  files?: FileChange[];
  commands?: CommandResult[];
  warnings?: Warning[];
  nextSteps?: NextStep[];
  metadata?: Record<string, unknown>;
}
```

Factory functions:
- `successResult(data, options)` - Successful operation
- `errorResult(message, options)` - Failed operation
- `warningResult(message, warnings, options)` - Partial success with warnings
- `partialResult(data, message, warnings, options)` - Mixed results

## Adapter System

### HTTP Adapter

Wraps Axios for HTTP operations:

```typescript
class HttpAdapter {
  async request(config: ApiRequest): Promise<ApiResponse>
  get(url, params?, headers?): Promise<ApiResponse>
  post(url, body?, headers?): Promise<ApiResponse>
  // ... other methods
}
```

### OpenAPI Adapter

Parses OpenAPI specifications:

```typescript
parseSpec(spec: OpenAPISpec): ApiEndpoint[]
generateRequestBody(endpoint: ApiEndpoint, spec: OpenAPISpec): object | null
```

## Template System

```typescript
interface Template {
  id: string;
  name: string;
  description: string;
  generate(config: Partial<ProjectConfig>): ProjectConfig;
}
```

Available templates:
- `rest-api` - Standard REST API with CRUD endpoints

## Core Modules

| Module | Purpose |
|--------|---------|
| `types.ts` | Zod schemas for domain objects |
| `config.ts` | Environment-based configuration |
| `logger.ts` | Structured logging |
| `registry.ts` | Typed registration system |
| `results.ts` | Structured result format |
| `validation.ts` | Health checks and diagnostics |
| `project-detector.ts` | Workspace analysis |
| `process-runner.ts` | Command execution |

## Data Flow

```
User/Agent Request
       │
       ▼
MCP Transport (stdio)
       │
       ▼
Server Request Handler
       │
       ├──► ListTools ──────────────────► RegistryManager → Tool list JSON
       │
       ├──► CallTool ──────────────────► Tool implementation
       │         │
       │         ▼
       │    Tool Handler
       │         │
       │         ▼
       │    Adapter / Validator / Detector
       │         │
       │         ▼
       │    External API / File System
       │
       ├──► ListResources ────────────► Resource list JSON
       ├──► ReadResource ──────────────► Resource content
       └──► ListPrompts ───────────────► Prompt list JSON
```

## Testing Strategy

### Unit Tests

- `tests/unit/http-adapter.test.ts` - HTTP adapter testing
- `tests/unit/openapi-adapter.test.ts` - OpenAPI parsing
- `tests/unit/types.test.ts` - Schema validation
- `tests/unit/rest-api-template.test.ts` - Template generation
- `tests/unit/validation.test.ts` - Health validation
- `tests/unit/project-detector.test.ts` - Project detection
- `tests/unit/process-runner.test.ts` - Process execution
- `tests/unit/registry.test.ts` - Registry management
- `tests/unit/results.test.ts` - Structured results

### Integration Tests

- `tests/integration/tool-handlers.test.ts` - Tool execution flows
- `tests/integration/external-services.test.ts` - Service connectivity
- `tests/integration/integration-mapping.test.ts` - Data transformation

## Error Handling

All tools return consistent error format with structured results:

```json
{
  "status": "error",
  "message": "Operation failed",
  "actions": [...],
  "nextSteps": [...]
}
```

## Extensibility

### Adding New Tools

1. Create `src/tools/new-tool.ts` with `registerNewToolTools(server: Server)`
2. Add registrar contract in `src/server/index.ts` initializeRegistries()
3. Export from `src/tools/index.ts`

### Adding New Templates

1. Create `src/templates/new-template.ts` implementing `Template` interface
2. Export from `src/templates/index.ts`

### Adding New Adapters

1. Create `src/adapters/new-adapter.ts`
2. Export from `src/adapters/index.ts`

## Security Considerations

- API tokens stored in-memory only (not persisted)
- No secret values in logs
- Input validation via Zod schemas
- Environment variable configuration for secrets
- Process runner with timeout protection

## Performance

- HTTP adapter tracks request duration
- No unnecessary object copying
- Lazy initialization of connections
- Configurable timeouts
- Process tracking for resource management
