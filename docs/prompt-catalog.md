# API MCP Prompt Catalog

This document describes how to use the API MCP prompt catalog with various AI coding agents.

## Overview

The API MCP server provides 8 first-class prompts for common API development workflows. Each prompt is designed to produce structured action plans, avoid generic advice, and clearly define when to ask for confirmation vs. continue automatically.

## Available Prompts

| Prompt | Description |
|--------|-------------|
| `bootstrap_local_api` | Bootstrap a new local API project from scratch |
| `integrate_api_into_existing_project` | Attach an API layer to an existing project |
| `add_auth_and_storage` | Add authentication and file storage |
| `add_payments_and_webhooks` | Add Stripe payments and webhook handling |
| `build_test_pipeline` | Build a comprehensive testing pipeline |
| `diagnose_local_api_failure` | Diagnose why an API fails to start |
| `generate_external_service_map` | Map all external service integrations |
| `prepare_api_for_deployment` | Prepare API for production deployment |

---

## Prompt Usage by AI Agent

### Claude Code

Claude Code can invoke MCP prompts using the `/prompt` command or through natural language requests.

#### Using natural language:

```
You: "Use the bootstrap_local_api prompt to create a new API at /projects/my-api"
```

Claude Code will:
1. Recognize the prompt name
2. Extract required arguments from the request
3. Call the MCP prompt
4. Present the action plan for confirmation
5. Execute approved actions

#### Direct MCP invocation:

```
/prompt bootstrap_local_api projectPath="/projects/my-api" template="express"
```

#### Example session:

```
User: Bootstrap a new Express API at /projects/my-api with healthcheck and OpenAPI

Claude: I'll use the bootstrap_local_api prompt to create this API.

Calling bootstrap_local_api with:
- projectPath: /projects/my-api
- template: express
- includeHealthcheck: true
- includeOpenApi: true

[Returns structured action plan with phases for:
- Project structure creation
- Package setup
- Configuration files
- Core middleware
- API endpoints
- OpenAPI docs
- Testing infrastructure]

Should I proceed with creating this API? (yes/no/modify)
```

### OpenCode

OpenCode uses the MCP protocol to connect to the API MCP server.

#### Configuration:

```json
// .opencode/mcp.json
{
  "mcpServers": {
    "api-mcp": {
      "command": "node",
      "args": ["/path/to/api-mcp/dist/server/index.js"],
      "env": {}
    }
  }
}
```

#### Using prompts in OpenCode:

```
@api-mcp bootstrap_local_api --project-path="/projects/my-api" --template="express"
```

#### Example workflow:

```bash
# List available prompts
@api-mcp list-prompts

# Generate external service map
@api-mcp generate_external_service_map --project-path="/my/project" --output-format="markdown"

# Diagnose a failure
@api-mcp diagnose_local_api_failure --project-path="/my/project" --symptom="server won't start"
```

### Codex CLI

Codex CLI connects to MCP servers via the `--mcp` flag or configuration file.

#### Configuration:

```json
// ~/.codex/config.json
{
  "mcpServers": {
    "api-mcp": {
      "command": "node",
      "args": ["/path/to/api-mcp/dist/server/index.js"]
    }
  }
}
```

#### Usage:

```bash
# Invoke prompt via Codex CLI
codex "Use the add_auth_and_storage prompt to add Clerk auth and S3 storage to /my-api"

# With explicit arguments
codex --prompt "bootstrap_local_api" --arg "projectPath=/projects/api" --arg "template=express"
```

---

## Prompt Details

### bootstrap_local_api

**Use when:** Starting a new API project from scratch.

**Inputs:**
- `projectPath` (required): Target directory
- `template`: express, fastify, or hono
- `port`: Server port (default: 3000)
- `apiVersion`: API prefix (default: /api/v1)
- `includeOpenApi`: Generate Swagger docs
- `includeHealthcheck`: Add /health endpoint
- `includeErrorHandler`: Add error middleware
- `includeEnvValidation`: Validate env on startup

**Outputs:**
- Complete project structure
- Configured package.json
- Working routes, controllers, services
- Test infrastructure

**Stop conditions:**
- Project path already has files (confirm overwrite)
- Port in use (confirm anyway or choose different)
- Invalid template (confirm or abort)

**Auto-continue:**
- Creates missing directories
- Adds dependencies to package.json
- Generates configuration files

---

### integrate_api_into_existing_project

**Use when:** Adding API capabilities to an existing app (Next.js, Remix, etc.).

**Inputs:**
- `projectPath` (required): Existing project location
- `mode`: standalone-server, monorepo-apps-api, colocated, external-backend, or auto
- `includeApiClient`: Generate client SDK
- `includeEnvExamples`: Generate .env.example

**Outputs:**
- Detected project type
- Integration strategy
- Modified/created files
- API routes and endpoints
- Required env vars

**Stop conditions:**
- Ambiguous project type (confirm or select manually)
- Mode conflicts with structure (confirm or change mode)
- Existing API patterns detected (show what will change)

**Auto-continue:**
- Creates missing directories
- Backs up existing files
- Adds dependencies

---

### add_auth_and_storage

**Use when:** Adding user authentication and/or file upload capabilities.

**Inputs:**
- `projectPath` (required): API project path
- `authProvider`: clerk, supabase, lucia, nextauth, custom-jwt
- `storageProvider`: s3, supabase-storage, local
- `authEnvVars`: Specific auth env vars (auto-detected if not provided)
- `storageEnvVars`: Specific storage env vars (auto-detected if not provided)

**Outputs:**
- Auth middleware and utilities
- Storage service adapter
- Protected route configuration
- Required env vars with examples
- Setup steps

**Stop conditions:**
- Required credentials missing (show vars, ask to continue without or abort)
- Auth/storage already configured (confirm overwrite, skip, or abort)

**Auto-continue:**
- Installs required packages
- Adds .env.example entries
- Shows setup commands (doesn't execute)

---

### add_payments_and_webhooks

**Use when:** Adding payment processing with Stripe.

**Inputs:**
- `projectPath` (required): API project path
- `paymentProvider`: stripe (only option currently)
- `webhookPort`: Local webhook testing port
- `includeTestMode`: Include test card examples

**Outputs:**
- Stripe client service
- Payment service with common operations
- Webhook handler with event registry
- Test card numbers
- Local webhook testing commands

**Stop conditions:**
- STRIPE_SECRET_KEY not set (show required env vars)
- Webhook secret not configured (warn about disabled verification)
- Existing webhook handler detected (confirm overwrite)

**Auto-continue:**
- Installs stripe package
- Adds .env.example entries
- Creates webhook endpoint
- Registers event handlers

---

### build_test_pipeline

**Use when:** Setting up comprehensive API testing.

**Inputs:**
- `projectPath` (required): API project path
- `testFramework`: vitest or jest
- `includeUnit`: Unit test templates
- `includeIntegration`: Integration test templates
- `includeSmoke`: Smoke test templates
- `includeContract`: Contract test templates
- `includeEnvValidation`: Env validation tests
- `includeWebhook`: Webhook test templates
- `coverageThreshold`: Minimum coverage %

**Outputs:**
- Test configuration
- Test directory structure
- Test utilities and fixtures
- Test templates per type
- npm scripts

**Stop conditions:**
- tests/ directory exists with files (confirm merge or overwrite)
- Existing test scripts (confirm override or preserve)

**Auto-continue:**
- Creates test directories
- Adds test dependencies
- Generates configuration

---

### diagnose_local_api_failure

**Use when:** An API server fails to start or returns errors.

**Inputs:**
- `projectPath` (required): Project with failure
- `symptom`: Description of failure
- `errorLog`: Error output if available

**Outputs:**
- Root cause analysis
- Diagnostic checks (pass/fail/warning)
- Solution steps with commands
- Files to check

**Stop conditions:**
- Before running destructive commands
- Before killing processes
- Before modifying config files

**Auto-continue:**
- Read-only diagnostics
- File existence checks
- Log analysis
- Configuration validation

---

### generate_external_service_map

**Use when:** Understanding all external integrations in a project.

**Inputs:**
- `projectPath` (required): Project to analyze
- `outputFormat`: json, markdown, or mermaid
- `includeTests`: Include test files
- `includeOptionals`: Include optional dependencies

**Outputs:**
- All external services detected
- Configuration status per service
- Missing integrations
- Environment variable groups
- Test coverage per service
- Risk assessment

**Stop conditions:**
- Before overwriting existing documentation
- If path is not a valid directory

**Auto-continue:**
- All analysis is read-only
- Output printed or written to file
- No project modifications

---

### prepare_api_for_deployment

**Use when:** Getting an API ready for production.

**Inputs:**
- `projectPath` (required): API project path
- `deploymentTarget`: vercel, aws-lambda, aws-ecs, docker, kubernetes, railway, render
- `includeMonitoring`: Add observability setup
- `includeCI`: Add CI/CD pipeline
- `domainName`: Custom domain

**Outputs:**
- Security checklist
- Monitoring configuration
- CI/CD pipeline
- Deployment configuration
- Production env vars
- Deployment commands

**Stop conditions:**
- Before modifying production env vars
- Before deploying to production
- If security issues found (resolve first)

**Auto-continue:**
- Creates configuration files
- Generates checklists
- Sets up monitoring
- Configures CI/CD

---

## Example Workflows

### New Project: Express API with Auth and Tests

```bash
# 1. Bootstrap the API
@api-mcp bootstrap_local_api --project-path="/projects/my-api" --template="express" --includeOpenApi=true

# 2. Add auth and storage
@api-mcp add_auth_and_storage --project-path="/projects/my-api" --authProvider="clerk" --storageProvider="s3"

# 3. Build test pipeline
@api-mcp build_test_pipeline --project-path="/projects/my-api" --includeUnit=true --includeIntegration=true --coverageThreshold=80

# 4. Generate external service map
@api-mcp generate_external_service_map --project-path="/projects/my-api" --output-format="markdown"

# 5. Prepare for deployment
@api-mcp prepare_api_for_deployment --project-path="/projects/my-api" --deploymentTarget="docker" --includeCI=true
```

### Diagnose and Fix

```bash
# Diagnose the failure
@api-mcp diagnose_local_api_failure --project-path="/projects/my-api" --symptom="server returns 500 on /users"

# The diagnosis might reveal:
# - Missing DATABASE_URL
# - Outdated pg package
# - Missing migration

# Fix the issues, then:
@api-mcp build_test_pipeline --project-path="/projects/my-api" --includeIntegration=true
```

### External Integration Audit

```bash
# Generate complete map
@api-mcp generate_external_service_map --project-path="/projects/existing-app" --output-format="json"

# Review output:
# - External services found
# - Missing test coverage
# - Risks identified
# - Env var groups

# Then address gaps:
@api-mcp build_test_pipeline --project-path="/projects/existing-app" --includeUnit=true --includeContract=true
```

---

## Constraints and Best Practices

### Always Define Stop Conditions

Each prompt explicitly defines when to pause and ask for user confirmation:

- Destructive operations (delete, overwrite)
- Production environment changes
- Missing credentials or configuration
- Security issues

### Avoid Vague Advice

Prompts produce specific, actionable steps:

- Instead of "setup authentication", specify "Install @clerk/clerk-sdk-node, create src/middleware/clerk.ts..."
- Instead of "secure the API", specify "Add rate limiting middleware with 100 req/min limit..."

### Structured Output

Prompts return machine-readable structures where possible:

- JSON for integration with other tools
- Markdown for human readability
- Mermaid diagrams for visual understanding

### Test Before Deploy

The recommended workflow:

1. `bootstrap_local_api` or `integrate_api_into_existing_project`
2. `add_auth_and_storage` or `add_payments_and_webhooks`
3. `build_test_pipeline`
4. `diagnose_local_api_failure` (if needed)
5. `generate_external_service_map` (audit)
6. `prepare_api_for_deployment`

---

## Troubleshooting

### Prompt not recognized

Ensure the MCP server is connected:
```bash
# Verify connection
claude --mcp-list
```

### Arguments not passed correctly

Use explicit argument syntax:
```
@api-mcp prompt_name --arg="value" --arg2="value2"
```

### Output format issues

Specify format explicitly:
```
--output-format="json"  # or "markdown" or "mermaid"
```
