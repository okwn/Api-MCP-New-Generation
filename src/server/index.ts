#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { config } from '../core/config.js';
import { logger } from '../core/logger.js';
import { registryManager, RegistryManager } from '../core/registry.js';
import { healthValidator } from '../core/validation.js';
import { registerApiTestingTools } from '../tools/api-testing.js';
import { registerProjectIntegrationTools } from '../tools/project-integration.js';
import { registerProjectConfigTools } from '../tools/project-config.js';
import { registerExternalServiceTools } from '../tools/external-services.js';
import { registerIntegrationMappingTools } from '../tools/integration-mapping.js';
import { registerDiagnosticsTools } from '../tools/diagnostics.js';
import { registerLocalServiceTools } from '../tools/local-service.js';
import { registerTestingTools } from '../tools/testing.js';
import { registerApiIntegrationMapTools } from '../tools/api-integration-map.js';
import { registerPrompts } from '../prompts/index.js';
import { registerDocumentationResources } from '../resources/documentation.js';
import { registerProjectResources, registerProcessResources } from '../resources/index.js';

export { registryManager };

class ApiMcpServer {
  private server: Server;
  private registry: RegistryManager;

  constructor() {
    this.registry = registryManager;
    this.server = new Server(
      {
        name: config.serverName,
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
          prompts: {},
          resources: {},
        },
      }
    );

    this.initializeRegistries();
    this.registerHandlers();
    this.registerAll();
  }

  private initializeRegistries(): void {
    // Register tool registrars
    this.registry.registerToolRegistrar({
      register: (server) => registerApiTestingTools(server),
      getContract: () => [
        {
          name: 'test_endpoint',
          description: 'Test an API endpoint by making an HTTP request',
          inputSchema: {
            type: 'object',
            properties: {
              url: { type: 'string', description: 'The URL to test' },
              method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
              params: { type: 'object' },
              body: { type: 'object' },
              headers: { type: 'object' },
              timeout: { type: 'number' },
            },
            required: ['url'],
          },
        },
        {
          name: 'test_batch_endpoints',
          description: 'Test multiple API endpoints in sequence',
          inputSchema: {
            type: 'object',
            properties: {
              endpoints: { type: 'array', items: { type: 'object' } },
            },
            required: ['endpoints'],
          },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerProjectConfigTools(server),
      getContract: () => [
        {
          name: 'create_project_config',
          description: 'Create a new API project configuration',
          inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
        },
        {
          name: 'get_project_config',
          description: 'Retrieve a saved project configuration',
          inputSchema: { type: 'object', properties: { projectName: { type: 'string' } }, required: ['projectName'] },
        },
        {
          name: 'list_projects',
          description: 'List all configured API projects',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'generate_template_project',
          description: 'Generate a project configuration from a template',
          inputSchema: {
            type: 'object',
            properties: {
              template: { type: 'string' },
              name: { type: 'string' },
              baseUrl: { type: 'string' },
            },
            required: ['name'],
          },
        },
        {
          name: 'delete_project',
          description: 'Remove a project configuration',
          inputSchema: { type: 'object', properties: { projectName: { type: 'string' } }, required: ['projectName'] },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerProjectIntegrationTools(server),
      getContract: () => [
        {
          name: 'attach_api_to_project',
          description: 'Attach an API service to an existing project',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string' },
              mode: { type: 'string', enum: ['standalone-server', 'monorepo-apps-api', 'colocated', 'external-backend', 'auto'] },
              includeApiClient: { type: 'boolean' },
              includeEnvExamples: { type: 'boolean' },
              dryRun: { type: 'boolean' },
              executePlan: { type: 'boolean' },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'analyze_project',
          description: 'Analyze project for API integration opportunities',
          inputSchema: {
            type: 'object',
            properties: { projectPath: { type: 'string' } },
            required: ['projectPath'],
          },
        },
        {
          name: 'generate_integration_plan',
          description: 'Generate integration plan without executing',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string' },
              mode: { type: 'string' },
            },
            required: ['projectPath'],
          },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerExternalServiceTools(server),
      getContract: () => [
        {
          name: 'connect_external_service',
          description: 'Register and test connection to an external API service',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              type: { type: 'string' },
              url: { type: 'string' },
              token: { type: 'string' },
            },
            required: ['name', 'type'],
          },
        },
        {
          name: 'test_connection',
          description: 'Test connectivity to a registered external service',
          inputSchema: {
            type: 'object',
            properties: { serviceName: { type: 'string' } },
            required: ['serviceName'],
          },
        },
        {
          name: 'list_connections',
          description: 'List all registered external service connections',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'disconnect_service',
          description: 'Remove an external service connection',
          inputSchema: { type: 'object', properties: { serviceName: { type: 'string' } }, required: ['serviceName'] },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerIntegrationMappingTools(server),
      getContract: () => [
        {
          name: 'create_integration_mapping',
          description: 'Create a mapping between source and target API fields',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              sourceService: { type: 'string' },
              targetService: { type: 'string' },
              mappings: { type: 'array', items: { type: 'object' } },
            },
            required: ['name', 'sourceService', 'targetService', 'mappings'],
          },
        },
        {
          name: 'get_integration_mapping',
          description: 'Retrieve an integration mapping by name',
          inputSchema: { type: 'object', properties: { mappingName: { type: 'string' } }, required: ['mappingName'] },
        },
        {
          name: 'list_mappings',
          description: 'List all integration mappings',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'apply_mapping',
          description: 'Apply an integration mapping to transform data',
          inputSchema: {
            type: 'object',
            properties: { mappingName: { type: 'string' }, data: { type: 'object' } },
            required: ['mappingName', 'data'],
          },
        },
        {
          name: 'delete_mapping',
          description: 'Delete an integration mapping',
          inputSchema: { type: 'object', properties: { mappingName: { type: 'string' } }, required: ['mappingName'] },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerDiagnosticsTools(server),
      getContract: () => [
        {
          name: 'server_health',
          description: 'Run health validation checks',
          inputSchema: { type: 'object', properties: { mode: { type: 'string', enum: ['health', 'full'] } } },
        },
        {
          name: 'server_diagnostics',
          description: 'Get comprehensive diagnostics',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'detect_project',
          description: 'Inspect a target workspace and identify project type',
          inputSchema: {
            type: 'object',
            properties: { workspacePath: { type: 'string' } },
            required: ['workspacePath'],
          },
        },
        {
          name: 'run_process',
          description: 'Safely run npm scripts, pnpm scripts, node commands, or test commands',
          inputSchema: {
            type: 'object',
            properties: {
              command: { type: 'string' },
              args: { type: 'array', items: { type: 'string' } },
              cwd: { type: 'string' },
              timeout: { type: 'number' },
              env: { type: 'object' },
            },
            required: ['command'],
          },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerLocalServiceTools(server),
      getContract: () => [
        {
          name: 'create_api_service',
          description: 'Create a new API service structure with routes, controllers, services, and middleware',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string', description: 'Target project path' },
              template: { type: 'string', enum: ['express', 'fastify', 'hono'], default: 'express' },
              name: { type: 'string', default: 'api-service' },
              port: { type: 'number', default: 3000 },
              generateOpenApi: { type: 'boolean', default: true },
              apiVersion: { type: 'string', default: '/api/v1' },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'generate_env_template',
          description: 'Generate environment variable templates for local, test, staging, and production',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string' },
              serviceName: { type: 'string', default: 'api-service' },
              port: { type: 'number', default: 3000 },
              generateAll: { type: 'boolean', default: false },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'run_local_api',
          description: 'Start the API server locally and perform smoke tests',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string' },
              port: { type: 'number' },
              command: { type: 'string', enum: ['npm', 'pnpm', 'node'] },
              script: { type: 'string' },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'stop_local_api',
          description: 'Stop the locally running API server',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'get_local_api_status',
          description: 'Get current status of local API server',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'generate_openapi_stub',
          description: 'Generate an OpenAPI specification stub',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string' },
              title: { type: 'string', default: 'API' },
              version: { type: 'string', default: '1.0.0' },
              basePath: { type: 'string', default: '/api/v1' },
              port: { type: 'number', default: 3000 },
            },
            required: ['projectPath'],
          },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerTestingTools(server),
      getContract: () => [
        {
          name: 'run_api_tests',
          description: 'Run API tests using Vitest. Supports unit tests, route tests, integration tests, smoke tests, env validation tests, contract tests, and webhook tests.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string', description: 'Path to the API project' },
              testType: {
                type: 'string',
                enum: ['unit', 'route', 'integration', 'smoke', 'env-validation', 'contract', 'webhook', 'all'],
                default: 'all',
                description: 'Type of tests to run',
              },
              coverage: { type: 'boolean', default: false, description: 'Generate coverage report' },
              watch: { type: 'boolean', default: false, description: 'Run in watch mode' },
              testName: { type: 'string', description: 'Filter tests by name (grep pattern)' },
              reporter: {
                type: 'string',
                enum: ['spec', 'json', 'verbose'],
                default: 'spec',
                description: 'Test reporter',
              },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'create_mock_server',
          description: 'Create a mock HTTP server for external API simulation. Useful for testing without hitting real external services.',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', default: 'mock-api', description: 'Name for the mock server' },
              port: { type: 'number', default: 3333, description: 'Port for mock server' },
              routes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    path: { type: 'string' },
                    method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
                    response: {
                      type: 'object',
                      properties: {
                        status: { type: 'number' },
                        body: {},
                        headers: { type: 'object' },
                      },
                    },
                    delay: { type: 'number' },
                  },
                },
              },
              latency: { type: 'number', description: 'Global latency for all routes in ms' },
            },
            required: ['routes'],
          },
        },
        {
          name: 'inspect_project_api_readiness',
          description: 'Inspect a project for API readiness. Reports missing tests, healthcheck, env validation, error handler, timeout handling, and API docs.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string', description: 'Path to the project to inspect' },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'generate_test_files',
          description: 'Generate standard test file templates for an API project.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string', description: 'Path to the project' },
              includeUnit: { type: 'boolean', default: true, description: 'Include unit test templates' },
              includeRoute: { type: 'boolean', default: true, description: 'Include route test templates' },
              includeIntegration: { type: 'boolean', default: true, description: 'Include integration test templates' },
              includeSmoke: { type: 'boolean', default: true, description: 'Include smoke test templates' },
              includeEnvValidation: { type: 'boolean', default: true, description: 'Include env validation test templates' },
              includeContract: { type: 'boolean', default: false, description: 'Include contract test templates' },
              includeWebhook: { type: 'boolean', default: false, description: 'Include webhook test templates' },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'stop_mock_server',
          description: 'Stop a running mock server by PID',
          inputSchema: {
            type: 'object',
            properties: {
              pid: { type: 'number', description: 'Process ID of mock server to stop' },
            },
            required: ['pid'],
          },
        },
      ],
    });

    this.registry.registerToolRegistrar({
      register: (server) => registerApiIntegrationMapTools(server),
      getContract: () => [
        {
          name: 'generate_api_integration_map',
          description: 'Generate a comprehensive map of all API-related connections in a project including endpoints, external services, auth dependencies, webhooks, notifications, env vars, and test coverage.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: { type: 'string', description: 'Path to the project directory to analyze' },
              includeTests: { type: 'boolean', default: true, description: 'Include test files in analysis' },
              includeOptionals: { type: 'boolean', default: true, description: 'Include optional dependencies' },
              outputFormat: { type: 'string', enum: ['json', 'markdown', 'mermaid'], default: 'json', description: 'Output format' },
            },
            required: ['projectPath'],
          },
        },
      ],
    });

    // Register prompt registrars
    this.registry.registerPromptRegistrar({
      register: (server) => registerPrompts(server),
      getContract: () => [
        {
          name: 'api_test_workflow',
          description: 'Step-by-step workflow for testing a new API endpoint',
          arguments: [
            { name: 'endpoint_url', description: 'The URL of the endpoint to test', required: true },
            { name: 'method', description: 'HTTP method', required: false },
          ],
        },
        {
          name: 'integration_setup',
          description: 'Guide for setting up a new API integration',
          arguments: [
            { name: 'project_name', description: 'Name of the integration project', required: true },
            { name: 'api_type', description: 'Type of API (rest, graphql, grpc)', required: false },
          ],
        },
        {
          name: 'external_service_diagnostic',
          description: 'Diagnostic workflow for troubleshooting external service connectivity',
          arguments: [{ name: 'service_name', description: 'Name of the service having issues', required: true }],
        },
      ],
    });

    // Register resource registrars
    this.registry.registerResourceRegistrar({
      register: (server) => registerDocumentationResources(server),
      getContract: () => [
        { uri: 'api://docs/getting-started', name: 'Getting Started', description: 'Getting started guide' },
        { uri: 'api://docs/api-testing', name: 'API Testing', description: 'API testing guide' },
        { uri: 'api://docs/project-configuration', name: 'Project Configuration', description: 'Project configuration guide' },
        { uri: 'api://docs/integration-mapping', name: 'Integration Mapping', description: 'Integration mapping guide' },
      ],
      registerTemplates: (server) => registerProjectResources(server),
      getTemplateContract: () => [
        {
          uriTemplate: 'api://project/{projectName}',
          name: 'Project Details',
          description: 'Get details for a specific API project',
          mimeType: 'application/json',
        },
      ],
    });

    this.registry.registerResourceRegistrar({
      register: (server) => registerProcessResources(server),
      getContract: () => [
        { uri: 'api://processes', name: 'Running Processes', description: 'Currently running processes' },
        { uri: 'api://health', name: 'Server Health', description: 'Current server health status' },
      ],
    });

    logger.info('Registries initialized');
  }

  private registerHandlers(): void {
    // Fallback handlers - specific handlers registered per tool
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      logger.debug('Tool call received', { name: request.params.name });
      return { content: [{ type: 'text', text: 'Not implemented' }], isError: true };
    });

    logger.info('Request handlers registered');
  }

  private registerAll(): void {
    this.registry.registerAll(this.server);
    logger.info('All tools, prompts, and resources registered via registry');
  }

  async start(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);

    // Run startup validation
    const health = await healthValidator.validate();
    if (health.status === 'unhealthy') {
      logger.error('Server starting in unhealthy state', { health });
    } else {
      logger.info('Server health check passed', { status: health.status });
    }

    logger.info(`API MCP Server started on ${config.serverHost}:${config.serverPort}`);
  }
}

const server = new ApiMcpServer();
server.start().catch((error) => {
  logger.error('Failed to start server', { error: error.message });
  process.exit(1);
});
