/**
 * Prompt Catalog for API MCP Server
 *
 * Exports all available prompts for the MCP server.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';

// Export all prompts
export { bootstrapLocalApiPrompt } from './bootstrap-local-api.js';
export { integrateApiIntoExistingProjectPrompt } from './integrate-api-into-existing-project.js';
export { addAuthAndStoragePrompt } from './add-auth-and-storage.js';
export { addPaymentsAndWebhooksPrompt } from './add-payments-and-webhooks.js';
export { buildTestPipelinePrompt } from './build-test-pipeline.js';
export { diagnoseLocalApiFailurePrompt } from './diagnose-local-api-failure.js';
export { generateExternalServiceMapPrompt } from './generate-external-service-map.js';
export { prepareApiForDeploymentPrompt } from './prepare-api-for-deployment.js';

// Prompt metadata for registration
export const PROMPTS = [
  {
    name: 'bootstrap_local_api',
    description: 'Bootstrap a new local API project with routes, controllers, services, and middleware. Produces a complete, runnable API service.',
    arguments: [
      { name: 'projectPath', description: 'Target directory where the API project will be created (absolute path)', required: true },
      { name: 'template', description: 'Framework template: express (default), fastify, or hono', required: false },
      { name: 'port', description: 'Port number for the local server (default: 3000)', required: false },
      { name: 'apiVersion', description: 'API version prefix, e.g., /api/v1 (default: /api/v1)', required: false },
      { name: 'includeOpenApi', description: 'Generate OpenAPI specification (default: true)', required: false },
      { name: 'includeHealthcheck', description: 'Include healthcheck endpoint /health (default: true)', required: false },
      { name: 'includeErrorHandler', description: 'Include global error handler middleware (default: true)', required: false },
      { name: 'includeEnvValidation', description: 'Include environment validation on startup (default: true)', required: false },
    ],
  },
  {
    name: 'integrate_api_into_existing_project',
    description: 'Attach an API service layer to an existing project. Detects project type and adapts integration strategy accordingly.',
    arguments: [
      { name: 'projectPath', description: 'Path to the existing project (absolute path)', required: true },
      { name: 'mode', description: 'Integration mode: standalone-server, monorepo-apps-api, colocated, external-backend, or auto', required: false },
      { name: 'includeApiClient', description: 'Generate client SDK for consuming the API (default: true)', required: false },
      { name: 'includeEnvExamples', description: 'Generate .env.example files (default: true)', required: false },
    ],
  },
  {
    name: 'add_auth_and_storage',
    description: 'Add authentication and file storage capabilities to an API project. Supports Clerk, Supabase Auth, Lucia, NextAuth, or custom JWT for auth. Supports S3, Supabase Storage, or local filesystem for storage.',
    arguments: [
      { name: 'projectPath', description: 'Path to the API project (absolute path)', required: true },
      { name: 'authProvider', description: 'Auth provider: clerk, supabase, lucia, nextauth, or custom-jwt', required: false },
      { name: 'storageProvider', description: 'Storage provider: s3, supabase-storage, or local', required: false },
    ],
  },
  {
    name: 'add_payments_and_webhooks',
    description: 'Add payment processing (Stripe) and webhook handling to an API project. Sets up payment intents, customer management, and webhook event processing.',
    arguments: [
      { name: 'projectPath', description: 'Path to the API project (absolute path)', required: true },
      { name: 'paymentProvider', description: 'Payment provider (only stripe is supported currently)', required: false },
      { name: 'webhookPort', description: 'Port for local webhook testing server (default: 3000)', required: false },
      { name: 'includeTestMode', description: 'Include test mode configuration and test card examples (default: true)', required: false },
    ],
  },
  {
    name: 'build_test_pipeline',
    description: 'Build a comprehensive API testing pipeline with unit tests, integration tests, smoke tests, contract tests, and environment validation tests.',
    arguments: [
      { name: 'projectPath', description: 'Path to the API project (absolute path)', required: true },
      { name: 'testFramework', description: 'Test framework to use: vitest (default) or jest', required: false },
      { name: 'includeUnit', description: 'Include unit test templates (default: true)', required: false },
      { name: 'includeIntegration', description: 'Include integration test templates (default: true)', required: false },
      { name: 'includeSmoke', description: 'Include smoke test templates (default: true)', required: false },
      { name: 'includeContract', description: 'Include API contract test templates (default: false)', required: false },
      { name: 'includeEnvValidation', description: 'Include environment validation tests (default: true)', required: false },
      { name: 'includeWebhook', description: 'Include webhook test templates (default: false)', required: false },
      { name: 'coverageThreshold', description: 'Minimum coverage threshold percentage (default: 70)', required: false },
    ],
  },
  {
    name: 'diagnose_local_api_failure',
    description: 'Diagnose why a local API server fails to start or returns errors. Performs systematic checks for configuration, dependencies, code issues, and network problems.',
    arguments: [
      { name: 'projectPath', description: 'Path to the API project with the failure (absolute path)', required: true },
      { name: 'symptom', description: 'Description of the failure (e.g., "server won\'t start", "returns 500 on /users")', required: false },
      { name: 'errorLog', description: 'Error log output if available (paste error message)', required: false },
    ],
  },
  {
    name: 'generate_external_service_map',
    description: 'Generate a comprehensive map of all external service integrations in a project including S3, Stripe, Supabase, PostgreSQL, Telegram, Resend, and more.',
    arguments: [
      { name: 'projectPath', description: 'Path to the project to analyze (absolute path)', required: true },
      { name: 'outputFormat', description: 'Output format: json (default), markdown, or mermaid', required: false },
      { name: 'includeTests', description: 'Include test files in analysis (default: true)', required: false },
      { name: 'includeOptionals', description: 'Include optional dependencies in analysis (default: true)', required: false },
    ],
  },
  {
    name: 'prepare_api_for_deployment',
    description: 'Prepare an API project for production deployment. Covers security checklist, monitoring setup, CI/CD pipeline, environment configuration, and deployment to various targets.',
    arguments: [
      { name: 'projectPath', description: 'Path to the API project (absolute path)', required: true },
      { name: 'deploymentTarget', description: 'Target deployment platform: vercel, aws-lambda, aws-ecs, docker, kubernetes, railway, render', required: false },
      { name: 'includeMonitoring', description: 'Include monitoring and observability setup (default: true)', required: false },
      { name: 'includeCI', description: 'Include CI/CD pipeline configuration (default: true)', required: false },
      { name: 'domainName', description: 'Custom domain name for the API (optional)', required: false },
    ],
  },
];

export function registerPrompts(server: Server): void {
  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
      prompts: PROMPTS,
    };
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        {
          uri: 'api://projects',
          name: 'API Projects',
          description: 'List of all configured API projects',
          mimeType: 'application/json',
        },
        {
          uri: 'api://connections',
          name: 'External Connections',
          description: 'List of all registered external service connections',
          mimeType: 'application/json',
        },
        {
          uri: 'api://mappings',
          name: 'Integration Mappings',
          description: 'List of all integration field mappings',
          mimeType: 'application/json',
        },
        {
          uri: 'api://prompts',
          name: 'Prompt Catalog',
          description: 'List of all available prompts for API project operations',
          mimeType: 'application/json',
        },
      ],
    };
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => {
    return {
      resourceTemplates: [
        {
          uriTemplate: 'api://project/{projectName}',
          name: 'Project Details',
          description: 'Get details for a specific API project',
          mimeType: 'application/json',
        },
        {
          uriTemplate: 'api://connection/{serviceName}',
          name: 'Connection Details',
          description: 'Get details for a specific external connection',
          mimeType: 'application/json',
        },
        {
          uriTemplate: 'api://mapping/{mappingName}',
          name: 'Mapping Details',
          description: 'Get details for a specific integration mapping',
          mimeType: 'application/json',
        },
        {
          uriTemplate: 'api://prompt/{promptName}',
          name: 'Prompt Details',
          description: 'Get details and action plan for a specific prompt',
          mimeType: 'application/json',
        },
      ],
    };
  });

  logger.info('Prompts and resources registered', { promptCount: PROMPTS.length });
}
