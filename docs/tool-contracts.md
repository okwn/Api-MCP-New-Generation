# Tool Contracts

This document describes all MCP tools, their input schemas, and expected outputs.

## Table of Contents

1. [API Testing Tools](#api-testing-tools)
2. [Project Integration Tools](#project-integration-tools)
3. [External Service Tools](#external-service-tools)
4. [Integration Mapping Tools](#integration-mapping-tools)
5. [Diagnostics Tools](#diagnostics-tools)

---

## API Testing Tools

### `test_endpoint`

Test a single API endpoint by making an HTTP request.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "url": {
      "type": "string",
      "description": "The URL to test"
    },
    "method": {
      "type": "string",
      "enum": ["GET", "POST", "PUT", "PATCH", "DELETE"],
      "description": "HTTP method (default: GET)"
    },
    "params": {
      "type": "object",
      "description": "Query parameters"
    },
    "body": {
      "type": "object",
      "description": "Request body (for POST, PUT, PATCH)"
    },
    "headers": {
      "type": "object",
      "description": "Additional headers"
    },
    "timeout": {
      "type": "number",
      "description": "Request timeout in milliseconds"
    }
  },
  "required": ["url"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "status": 200,
    "statusText": "OK",
    "data": {},
    "headers": {},
    "duration": 150
  },
  "actions": [...],
  "warnings": [...],
  "nextSteps": [...]
}
```

---

### `test_batch_endpoints`

Test multiple API endpoints in sequence.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "endpoints": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "url": { "type": "string" },
          "method": { "type": "string" },
          "params": { "type": "object" },
          "body": { "type": "object" },
          "headers": { "type": "object" }
        }
      }
    }
  },
  "required": ["endpoints"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "results": [
      { "status": 200, "statusText": "OK", "data": {}, "headers": {}, "duration": 150 },
      { "status": 201, "statusText": "Created", "data": {}, "headers": {}, "duration": 200 }
    ]
  },
  "actions": [...],
  "nextSteps": [...]
}
```

---

## Project Integration Tools

### `create_project_config`

Create a new API project configuration with endpoints and authentication.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Project name"
    },
    "baseUrl": {
      "type": "string",
      "description": "Base URL for the API"
    },
    "apiPrefix": {
      "type": "string",
      "description": "API prefix (e.g., /api/v1)"
    },
    "auth": {
      "type": "object",
      "properties": {
        "type": { "type": "string", "enum": ["none", "bearer", "basic", "api-key"] },
        "token": { "type": "string" },
        "username": { "type": "string" },
        "password": { "type": "string" },
        "apiKeyHeader": { "type": "string" }
      }
    },
    "endpoints": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "name": { "type": "string" },
          "url": { "type": "string" },
          "method": { "type": "string" },
          "description": { "type": "string" }
        }
      }
    }
  },
  "required": ["name"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "project": {
      "name": "my-api",
      "baseUrl": "https://api.example.com",
      "apiPrefix": "/api/v1",
      "auth": { "type": "bearer" },
      "endpoints": [...]
    }
  },
  "actions": [
    { "type": "project:created", "description": "Project config created", "timestamp": "..." }
  ]
}
```

---

### `get_project_config`

Retrieve a saved project configuration.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectName": {
      "type": "string",
      "description": "Name of the project to retrieve"
    }
  },
  "required": ["projectName"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "name": "my-api",
    "baseUrl": "https://api.example.com",
    ...
  }
}
```

---

### `list_projects`

List all configured API projects.

**Input Schema:**
```json
{ "type": "object", "properties": {} }
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "projects": ["my-api", "external-service", ...]
  }
}
```

---

### `generate_template_project`

Generate a project configuration from a template.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "template": {
      "type": "string",
      "default": "rest-api",
      "description": "Template ID (currently only 'rest-api')"
    },
    "name": {
      "type": "string",
      "description": "Project name"
    },
    "baseUrl": {
      "type": "string",
      "description": "Base URL for the API"
    }
  },
  "required": ["name"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "project": {
      "name": "my-api",
      "endpoints": [
        { "id": "list", "method": "GET", ... },
        { "id": "get", "method": "GET", ... },
        { "id": "create", "method": "POST", ... },
        { "id": "update", "method": "PUT", ... },
        { "id": "delete", "method": "DELETE", ... }
      ]
    }
  },
  "actions": [...]
}
```

---

### `delete_project`

Remove a project configuration.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectName": {
      "type": "string"
    }
  },
  "required": ["projectName"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": { "deleted": true }
}
```

---

## External Service Tools

### `connect_external_service`

Register and test connection to an external API service.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Service name/identifier"
    },
    "type": {
      "type": "string",
      "description": "Service type (e.g., openai, stripe, github)"
    },
    "url": {
      "type": "string",
      "description": "Base URL of the external service"
    },
    "token": {
      "type": "string",
      "description": "API token/key for authentication"
    }
  },
  "required": ["name", "type"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "connection": {
      "id": "uuid",
      "name": "stripe-api",
      "type": "payment",
      "url": "https://api.stripe.com/v1",
      "status": "connected",
      "lastChecked": "2024-01-01T00:00:00Z"
    }
  },
  "actions": [...]
}
```

---

### `test_connection`

Test connectivity to a registered external service.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "serviceName": {
      "type": "string",
      "description": "Name of the service to test"
    },
    "testEndpoint": {
      "type": "string",
      "description": "Optional specific endpoint to test"
    }
  },
  "required": ["serviceName"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "status": "connected",
    "responseTime": 150,
    "httpStatus": 200
  }
}
```

---

### `list_connections`

List all registered external service connections.

**Input Schema:**
```json
{ "type": "object", "properties": {} }
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "connections": [
      {
        "id": "uuid",
        "name": "stripe-api",
        "type": "payment",
        "status": "connected"
      }
    ]
  }
}
```

---

### `disconnect_service`

Remove an external service connection.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "serviceName": {
      "type": "string"
    }
  },
  "required": ["serviceName"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": { "success": true }
}
```

---

## Integration Mapping Tools

### `create_integration_mapping`

Create a mapping between source and target API fields for data transformation.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Name of the integration mapping"
    },
    "sourceService": {
      "type": "string",
      "description": "Source service identifier"
    },
    "targetService": {
      "type": "string",
      "description": "Target service identifier"
    },
    "mappings": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "sourcePath": {
            "type": "string",
            "description": "JSON path in source (e.g., data.user.id)"
          },
          "targetPath": {
            "type": "string",
            "description": "JSON path in target (e.g., user.externalId)"
          },
          "transform": {
            "type": "string",
            "description": "Optional transformation function name"
          }
        }
      }
    }
  },
  "required": ["name", "sourceService", "targetService", "mappings"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "mapping": {
      "id": "uuid",
      "name": "user-sync",
      "sourceService": "internal-api",
      "targetService": "crm",
      "mappings": [...]
    }
  },
  "actions": [...]
}
```

---

### `get_integration_mapping`

Retrieve an integration mapping by name.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "mappingName": {
      "type": "string"
    }
  },
  "required": ["mappingName"]
}
```

---

### `list_mappings`

List all integration mappings.

**Input Schema:**
```json
{ "type": "object", "properties": {} }
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "mappings": [...]
  }
}
```

---

### `apply_mapping`

Apply an integration mapping to transform data from source to target format.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "mappingName": {
      "type": "string"
    },
    "data": {
      "type": "object",
      "description": "Source data to transform"
    }
  },
  "required": ["mappingName", "data"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "result": {
      "externalId": "123",
      "displayName": "Test User"
    }
  },
  "actions": [...]
}
```

---

### `delete_mapping`

Delete an integration mapping.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "mappingName": {
      "type": "string"
    }
  },
  "required": ["mappingName"]
}
```

---

## Diagnostics Tools

### `server_health`

Run health validation checks including env vars, workspace, node compatibility, and adapter registration.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "mode": {
      "type": "string",
      "enum": ["health", "full"],
      "default": "full",
      "description": "Validation mode"
    }
  }
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "status": "healthy|degraded|unhealthy",
    "timestamp": "2024-01-01T00:00:00Z",
    "version": "1.0.0",
    "nodeVersion": "v20.0.0",
    "platform": "win32",
    "arch": "x64",
    "checks": {
      "requiredEnvVars": [...],
      "tempWorkspace": {...},
      "nodeCompatibility": {...},
      "adapterRegistration": [...]
    },
    "adapters": [...],
    "uptime": 12345,
    "warnings": [...]
  }
}
```

---

### `server_diagnostics`

Get comprehensive diagnostics including loaded tools, prompts, resources, and missing integrations.

**Input Schema:**
```json
{ "type": "object", "properties": {} }
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "status": "ok|warning|error",
    "timestamp": "2024-01-01T00:00:00Z",
    "loadedTools": [
      {
        "name": "test_endpoint",
        "description": "...",
        "inputSchema": {...}
      }
    ],
    "loadedPrompts": [...],
    "loadedResources": [...],
    "loadedResourceTemplates": [...],
    "missingOptionalIntegrations": [
      {
        "name": "external-api-token",
        "reason": "...",
        "suggestion": "..."
      }
    ],
    "serverMetrics": {
      "uptime": 12345,
      "memoryUsage": {...},
      "platform": "win32"
    }
  }
}
```

---

### `detect_project`

Inspect a target workspace and identify project type, frameworks, and configuration.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "workspacePath": {
      "type": "string",
      "description": "Path to the workspace to analyze"
    }
  },
  "required": ["workspacePath"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "project": {
      "type": "express|fastify|nextjs|frontend|api-ready|node",
      "confidence": 85,
      "indicators": ["Detected express", "Detected TypeScript"],
      "hasTypeScript": true,
      "hasESLint": true,
      "hasTests": true,
      "frameworks": ["express"],
      "buildTool": "vite",
      "packageManager": "npm",
      "scripts": {...},
      "entryPoints": ["src/index.ts"]
    },
    "workspace": "/path/to/workspace",
    "analyzedFiles": ["package.json", "tsconfig.json"],
    "recommendations": ["Add test suite for reliability"]
  },
  "actions": [...],
  "nextSteps": [...]
}
```

---

### `run_process`

Safely run npm scripts, pnpm scripts, node commands, or test commands.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "command": {
      "type": "string",
      "description": "Command to run (npm, pnpm, node, npx)"
    },
    "args": {
      "type": "array",
      "items": { "type": "string" },
      "description": "Command arguments"
    },
    "cwd": {
      "type": "string",
      "description": "Working directory"
    },
    "timeout": {
      "type": "number",
      "description": "Timeout in milliseconds (default: 60000)"
    },
    "env": {
      "type": "object",
      "description": "Environment variables to set"
    }
  },
  "required": ["command"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "exitCode": 0,
    "stdout": "...",
    "stderr": "...",
    "duration": 1234,
    "command": "npm",
    "args": ["run", "build"],
    "workingDirectory": "/path/to/project"
  },
  "actions": [
    { "type": "process:start", "description": "Running: npm run build", "timestamp": "..." },
    { "type": "process:exit", "description": "Process exited with code 0 in 1234ms", "timestamp": "..." }
  ],
  "nextSteps": [...]
}
```

---

## Local Service Tools

### `create_api_service`

Create a new API service structure with routes, controllers, services, and middleware. Detects existing backends and avoids conflicts.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectPath": {
      "type": "string",
      "description": "Target project path where to create the API service"
    },
    "template": {
      "type": "string",
      "enum": ["express", "fastify", "hono"],
      "default": "express",
      "description": "API framework template"
    },
    "name": {
      "type": "string",
      "default": "api-service",
      "description": "Service name"
    },
    "port": {
      "type": "number",
      "default": 3000,
      "description": "Port number for the API server"
    },
    "generateOpenApi": {
      "type": "boolean",
      "default": true,
      "description": "Whether to generate OpenAPI specification"
    },
    "apiVersion": {
      "type": "string",
      "default": "/api/v1",
      "description": "API version base path"
    }
  },
  "required": ["projectPath"]
}
```

**Output:**
```json
{
  "status": "success",
  "message": "Created express API service",
  "data": {
    "servicePath": "/path/to/project/src",
    "files": [
      { "path": "package.json", "action": "created" },
      { "path": "src/app.ts", "action": "created" }
    ],
    "routes": ["GET /health", "GET /ready", "GET /api/v1/status", "POST /api/v1/echo"],
    "middlewares": ["request logging", "error handling", "CORS", "body parsing"],
    "endpoints": [
      "/health - Health check",
      "/ready - Readiness check",
      "/api/v1/status - API status",
      "/api/v1/echo - Echo endpoint"
    ]
  },
  "actions": [
    { "type": "service:init", "description": "Initializing express API service", "timestamp": "..." },
    { "type": "backend:detected", "description": "Checking for existing backend", "timestamp": "..." }
  ],
  "nextSteps": [
    { "action": "Install dependencies: npm install", "reason": "Project needs dependencies", "priority": "high" }
  ]
}
```

**Error Response (Backend Exists):**
```json
{
  "status": "error",
  "message": "Backend already exists at /path: express",
  "data": {
    "hasBackend": { "exists": true, "type": "express" },
    "detected": true
  },
  "actions": [...]
}
```

---

### `generate_env_template`

Generate environment variable templates for local, test, staging, and production environments with clear separation of required and optional variables.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectPath": {
      "type": "string",
      "description": "Target project path"
    },
    "serviceName": {
      "type": "string",
      "default": "api-service",
      "description": "Service name for comments"
    },
    "port": {
      "type": "number",
      "default": 3000,
      "description": "Default port"
    },
    "generateAll": {
      "type": "boolean",
      "default": false,
      "description": "Generate all env types (local, test, staging, production)"
    }
  },
  "required": ["projectPath"]
}
```

**Output:**
```json
{
  "status": "success",
  "message": "Generated 3 environment templates",
  "data": {
    "templates": [
      {
        "envType": "local",
        "filePath": "/path/.env",
        "variables": [
          { "name": "NODE_ENV", "required": true, "example": "development", "description": "Node environment" },
          { "name": "PORT", "required": true, "example": "3000", "description": "Server port" }
        ]
      }
    ],
    "files": [".env", ".env.test", ".env.example"]
  },
  "actions": [
    { "type": "env:init", "description": "Starting environment template generation", "timestamp": "..." }
  ],
  "nextSteps": [
    { "action": "Copy .env.example to .env and fill in values", "reason": "Environment-specific values", "priority": "high" }
  ]
}
```

---

### `run_local_api`

Start the API server locally, verify port is reachable, perform smoke tests, and return logs and status.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectPath": {
      "type": "string",
      "description": "Path to the API project"
    },
    "port": {
      "type": "number",
      "description": "Override port"
    },
    "command": {
      "type": "string",
      "enum": ["npm", "pnpm", "node"],
      "description": "Package manager or node"
    },
    "script": {
      "type": "string",
      "description": "Script to run (default: dev)"
    }
  },
  "required": ["projectPath"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "pid": 12345,
    "port": 3000,
    "reachable": true,
    "endpoints": [
      { "url": "http://localhost:3000/health", "status": 200, "responseTime": 5 },
      { "url": "http://localhost:3000/ready", "status": 200, "responseTime": 3 }
    ],
    "logs": ["Server running on port 3000", "Health check passed"],
    "errors": [],
    "warnings": [],
    "startupDuration": 2340,
    "reachableUrls": ["http://localhost:3000/health", "http://localhost:3000/ready"],
    "failedEndpoints": []
  },
  "actions": [
    { "type": "api:start", "description": "Starting API on port 3000", "timestamp": "..." },
    { "type": "api:ready", "description": "API server is ready", "timestamp": "..." }
  ]
}
```

---

### `stop_local_api`

Stop the locally running API server.

**Input Schema:**
```json
{ "type": "object", "properties": {} }
```

**Output:**
```json
{
  "status": "success",
  "data": { "stopped": true },
  "actions": [
    { "type": "api:stop", "description": "API process terminated", "timestamp": "..." }
  ]
}
```

---

### `get_local_api_status`

Get the current status of the local API server.

**Input Schema:**
```json
{ "type": "object", "properties": {} }
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "running": true,
    "pid": 12345,
    "logs": ["Server running on port 3000"]
  }
}
```

---

### `generate_openapi_stub`

Generate an OpenAPI specification stub for the project.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectPath": {
      "type": "string",
      "description": "Target project path"
    },
    "title": {
      "type": "string",
      "default": "API",
      "description": "OpenAPI title"
    },
    "version": {
      "type": "string",
      "default": "1.0.0",
      "description": "API version"
    },
    "basePath": {
      "type": "string",
      "default": "/api/v1",
      "description": "Base path for API routes"
    },
    "port": {
      "type": "number",
      "default": 3000,
      "description": "Server port"
    }
  },
  "required": ["projectPath"]
}
```

**Output:**
```json
{
  "status": "success",
  "message": "OpenAPI stub generated",
  "data": {
    "filePath": "/path/docs/openapi.json",
    "endpoints": ["/health", "/ready", "/api/v1/status", "/api/v1/echo"]
  }
}
```

---

## Project Integration Tools

### `attach_api_to_project`

Attach an API service to an existing project. Analyzes project structure, determines integration mode, generates a plan, and optionally executes the integration with verification.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectPath": {
      "type": "string",
      "description": "Path to the existing project"
    },
    "mode": {
      "type": "string",
      "enum": ["standalone-server", "monorepo-apps-api", "colocated", "external-backend", "auto"],
      "default": "auto",
      "description": "Integration mode (auto-detects if not specified)"
    },
    "includeApiClient": {
      "type": "boolean",
      "default": true,
      "description": "Include frontend API client"
    },
    "includeEnvExamples": {
      "type": "boolean",
      "default": true,
      "description": "Include environment examples"
    },
    "includeErrorBoundary": {
      "type": "boolean",
      "default": true,
      "description": "Include React error boundary (if React detected)"
    },
    "apiTemplate": {
      "type": "string",
      "enum": ["express", "fastify", "hono"],
      "default": "express",
      "description": "API template"
    },
    "dryRun": {
      "type": "boolean",
      "default": false,
      "description": "Generate plan without executing"
    },
    "createBackup": {
      "type": "boolean",
      "default": true,
      "description": "Create backup of existing files"
    },
    "executePlan": {
      "type": "boolean",
      "default": false,
      "description": "Execute the plan after generating"
    }
  },
  "required": ["projectPath"]
}
```

**Output (Dry Run):**
```json
{
  "status": "success",
  "message": "Dry run - no changes made",
  "data": {
    "analysis": {
      "mode": "colocated",
      "confidence": 85,
      "recommendedLocation": "/path/src/api",
      "detectedFrameworks": ["react", "nextjs"],
      "conflicts": [],
      "risks": []
    },
    "plan": {
      "filesToCreate": [...],
      "filesToModify": [...],
      "dependenciesToInstall": [...],
      "scriptsToAdd": [...]
    },
    "summary": {
      "filesToCreate": 5,
      "filesToModify": 0,
      "dependenciesToInstall": 3,
      "scriptsToAdd": 2,
      "risks": 1
    },
    "rollbackNotes": ["Delete created files: ..."],
    "nextRecommendedTests": ["Verify project still builds"]
  }
}
```

**Output (Execute):**
```json
{
  "status": "success",
  "data": {
    "analysis": {...},
    "plan": {...},
    "changeReport": {
      "filesCreated": ["src/api/index.ts", "src/lib/api-client.ts"],
      "filesModified": ["package.json"],
      "dependenciesInstalled": ["express", "cors"],
      "scriptsAdded": ["dev:api"],
      "totalChanges": 5
    },
    "diffSummary": {
      "additions": 2,
      "modifications": 1,
      "deletions": 0
    },
    "verificationResults": {
      "buildPasses": true,
      "apiStartable": true,
      "frontendCanReachApi": true,
      "errors": []
    },
    "rollbackScript": "/path/.integration-rollback.sh"
  }
}
```

### `analyze_project`

Analyze an existing project to determine API integration opportunities and recommended integration mode.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectPath": {
      "type": "string",
      "description": "Path to the project to analyze"
    }
  },
  "required": ["projectPath"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "analysis": {
      "mode": "colocated",
      "confidence": 85,
      "existingStructure": {
        "hasServer": false,
        "hasAppsDir": false,
        "hasSrcDir": true,
        "hasPagesDir": true,
        "hasAppDir": false,
        "hasComponents": true,
        "hasLib": true,
        "hasNextConfig": true,
        "hasViteConfig": false,
        "hasWebpackConfig": false
      },
      "detectedFrameworks": ["nextjs", "react"],
      "packageManager": "npm",
      "recommendedLocation": "/path/src/api",
      "conflicts": [],
      "risks": [
        { "level": "low", "description": "No src directory - will be created" }
      ]
    },
    "summary": {
      "mode": "colocated",
      "confidence": 85,
      "recommendedLocation": "/path/src/api",
      "detectedFrameworks": ["nextjs", "react"],
      "conflicts": [],
      "riskLevel": "low"
    }
  }
}
```

### `generate_integration_plan`

Generate an integration plan for attaching an API to a project without executing it.

**Input Schema:**
```json
{
  "type": "object",
  "properties": {
    "projectPath": {
      "type": "string",
      "description": "Path to the project"
    },
    "mode": {
      "type": "string",
      "enum": ["standalone-server", "monorepo-apps-api", "colocated", "external-backend", "auto"],
      "default": "auto"
    },
    "includeApiClient": {
      "type": "boolean",
      "default": true
    },
    "includeEnvExamples": {
      "type": "boolean",
      "default": true
    },
    "includeErrorBoundary": {
      "type": "boolean",
      "default": true
    },
    "apiTemplate": {
      "type": "string",
      "enum": ["express", "fastify", "hono"],
      "default": "express"
    }
  },
  "required": ["projectPath"]
}
```

**Output:**
```json
{
  "status": "success",
  "data": {
    "analysis": {...},
    "plan": {
      "mode": "colocated",
      "filesToCreate": [
        {
          "path": "src/api/index.ts",
          "description": "API entry point",
          "content": "...",
          "overwriteRisk": "none"
        },
        {
          "path": "src/lib/api-client.ts",
          "description": "Frontend API client",
          "content": "...",
          "overwriteRisk": "low"
        }
      ],
      "filesToModify": [],
      "dependenciesToInstall": [
        { "name": "express", "reason": "Web framework" },
        { "name": "cors", "reason": "Cross-origin resource sharing" }
      ],
      "scriptsToAdd": [
        { "name": "dev:api", "command": "...", "reason": "Run API server" }
      ],
      "risks": [
        {
          "level": "low",
          "description": "No risks identified",
          "mitigation": "Standard integration pattern"
        }
      ],
      "rollbackNotes": ["Delete created files: ..."],
      "nextRecommendedTests": ["Verify project still builds"]
    },
    "summary": {
      "filesToCreate": 5,
      "filesToModify": 0,
      "dependenciesToInstall": 3,
      "scriptsToAdd": 2,
      "risks": 1
    }
  }
}
```

### Integration Modes

| Mode | Description | Recommended Location |
|------|-------------|---------------------|
| `standalone-server` | Separate server directory | `/server` |
| `monorepo-apps-api` | Monorepo with apps/api | `/apps/api` |
| `colocated` | API code in src/api | `/src/api` |
| `external-backend` | External API via env config | N/A |

### Generated Frontend API Client

The `src/lib/api-client.ts` includes:

- Environment-aware base URL configuration
- Fetch wrapper with timeout handling
- Error normalization for consistent error responses
- Type-safe methods (get, post, put, delete)
- Health check convenience method

---

## Structured Result Format

All tools return results in a consistent structured format:

```json
{
  "status": "success|error|warning|partial",
  "message": "Optional human-readable message",
  "data": {},
  "actions": [
    {
      "type": "action-type",
      "description": "Human-readable description",
      "timestamp": "ISO 8601 timestamp"
    }
  ],
  "files": [
    {
      "path": "/path/to/file",
      "action": "created|modified|deleted|read|analyzed",
      "size": 1234
    }
  ],
  "commands": [
    {
      "cmd": "npm",
      "args": ["run", "build"],
      "exitCode": 0,
      "output": "...",
      "duration": 1234
    }
  ],
  "warnings": [
    {
      "code": "WARNING_CODE",
      "message": "Warning description",
      "severity": "low|medium|high"
    }
  ],
  "nextSteps": [
    {
      "action": "Recommended action",
      "reason": "Why this is recommended",
      "priority": "high|medium|low"
    }
  ],
  "metadata": {}
}
```
