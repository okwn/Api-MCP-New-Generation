/**
 * Bootstrap Local API Prompt
 *
 * Guided workflow for bootstrapping a new local API project from scratch.
 * Produces a complete, runnable API service with proper structure.
 */

export interface BootstrapLocalApiInput {
  projectPath: string;
  template?: 'express' | 'fastify' | 'hono';
  port?: number;
  apiVersion?: string;
  includeOpenApi?: boolean;
  includeHealthcheck?: boolean;
  includeErrorHandler?: boolean;
  includeEnvValidation?: boolean;
}

export interface BootstrapLocalApiOutput {
  status: 'success' | 'partial' | 'error';
  servicePath: string;
  files: Array<{
    path: string;
    action: 'created' | 'modified';
  }>;
  routes: string[];
  middlewares: string[];
  endpoints: string[];
  packageJson?: Record<string, unknown>;
}

export const bootstrapLocalApiPrompt = {
  name: 'bootstrap_local_api',
  description: 'Bootstrap a new local API project with routes, controllers, services, and middleware. Produces a complete, runnable API service.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Target directory where the API project will be created (absolute path)',
      required: true,
    },
    {
      name: 'template',
      description: 'Framework template: express (default), fastify, or hono',
      required: false,
      default: 'express',
    },
    {
      name: 'port',
      description: 'Port number for the local server (default: 3000)',
      required: false,
      default: '3000',
    },
    {
      name: 'apiVersion',
      description: 'API version prefix, e.g., /api/v1 (default: /api/v1)',
      required: false,
      default: '/api/v1',
    },
    {
      name: 'includeOpenApi',
      description: 'Generate OpenAPI specification (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeHealthcheck',
      description: 'Include healthcheck endpoint /health (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeErrorHandler',
      description: 'Include global error handler middleware (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeEnvValidation',
      description: 'Include environment validation on startup (default: true)',
      required: false,
      default: 'true',
    },
  ],

  /**
   * Returns structured action plan for bootstrapping the API.
   */
  getActionPlan: (input: BootstrapLocalApiInput): string => {
    const template = input.template || 'express';
    const port = input.port || 3000;
    const apiVersion = input.apiVersion || '/api/v1';

    return `
# Bootstrap Local API Action Plan

## Project: ${input.projectPath}
## Template: ${template}
## Port: ${port}
## API Version: ${apiVersion}

## Phase 1: Project Structure
1. Create directory structure:
   - src/
     - routes/
     - controllers/
     - services/
     - middleware/
     - types/
     - utils/
   - tests/
     - unit/
     - integration/
     - smoke/
   - config/

## Phase 2: Package Setup
1. Initialize package.json with dependencies:
   - ${template} (core framework)
   - zod (validation)
   - dotenv (env management)
   - helmet/cors (security)
   - ${input.includeOpenApi !== false ? 'swagger-ui-express, swagger-jsdoc (OpenAPI)' : ''}
2. Initialize package.json with dev dependencies:
   - typescript
   - vitest (testing)
   - @types/*

## Phase 3: Configuration Files
1. Create tsconfig.json
2. Create .env.example with all required variables
3. Create vitest.config.ts
4. Create ${template}.config.ts (if applicable)

## Phase 4: Core Infrastructure
1. Create main entry point (src/index.ts)
2. Create app factory function
3. Setup ${template} server with middleware stack:
   - JSON body parsing
   - CORS
   - Security headers (helmet)
   - Request logging
   - Error handling
${input.includeEnvValidation !== false ? '4. Create env validation on startup using Zod' : ''}

## Phase 5: API Endpoints
${input.includeHealthcheck !== false ? '1. Create GET /health endpoint' : ''}
1. Create API version prefix: ${apiVersion}
2. Create sample resource routes (e.g., /users)
3. Create sample controller and service layers

${input.includeOpenApi !== false ? '## Phase 6: OpenAPI Documentation\n1. Create OpenAPI specification\n2. Add JSDoc annotations to routes\n3. Setup swagger-ui at /docs' : ''}

## Phase 7: Testing Infrastructure
1. Create test utilities
2. Create sample unit test
3. Create sample integration test
4. Create smoke test for healthcheck

## Stop Conditions - ASK FOR CONFIRMATION:
- If projectPath already contains files (confirm overwrite vs abort)
- If port is already in use (confirm use anyway vs choose different port)
- If template is not one of: express, fastify, hono (confirm proceed vs abort)

## Auto-Continue Conditions:
- Missing directories will be created automatically
- Missing dependencies will be added to package.json
- Configuration files will be created if not present
`;
  },
};

export default bootstrapLocalApiPrompt;
