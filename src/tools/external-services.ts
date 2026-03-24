/**
 * External Services Adapter MCP Tools
 *
 * MCP tools for managing external service integrations including:
 * - Service catalog browsing (new adapter-based)
 * - Connection management (legacy HTTP-based)
 * - Adapter configuration generation
 * - Integration validation
 */

import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { config } from '../core/config.js';
import { logger } from '../core/logger.js';
import { httpAdapter } from '../adapters/http-adapter.js';
import {
  adapters,
  adapterRegistry,
  getServiceCatalog,
  getServiceCatalogByCategory,
  getServiceCatalogById,
  getCompatibilityMatrix,
  getServiceRecommendations,
} from '../adapters/index.js';

// ============================================================================
// Connection Types (Legacy)
// ============================================================================

export interface ExternalServiceConnection {
  id: string;
  name: string;
  type: string;
  url?: string;
  token?: string;
  status: 'connected' | 'disconnected' | 'error';
  lastChecked?: Date;
}

const connections = new Map<string, ExternalServiceConnection>();

// ============================================================================
// Tool Schemas
// ============================================================================

const GetServiceCatalogArgsSchema = z.object({
  category: z.enum(['storage', 'database', 'auth', 'payments', 'messaging', 'infrastructure']).optional()
    .describe('Filter by service category'),
  adapterId: z.string().optional().describe('Get specific adapter by ID'),
});

const GetAdapterConfigArgsSchema = z.object({
  adapterId: z.string().describe('Adapter ID to get configuration for'),
  projectPath: z.string().describe('Path to project for template generation'),
  includeEnvExample: z.boolean().default(true).describe('Include example .env entries'),
});

const ValidateIntegrationArgsSchema = z.object({
  adapterId: z.string().describe('Adapter ID to validate'),
  projectPath: z.string().describe('Path to project to validate'),
});

const ListCompatibleAdaptersArgsSchema = z.object({
  compatibility: z.enum(['local-only', 'local-staging', 'production-ready']).optional()
    .describe('Filter by compatibility level'),
  category: z.enum(['storage', 'database', 'auth', 'payments', 'messaging', 'infrastructure']).optional()
    .describe('Filter by category'),
});

// ============================================================================
// Tool Registration
// ============================================================================

export function registerExternalServiceTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        // New Adapter-Based Tools
        {
          name: 'get_service_catalog',
          description: 'Get the service catalog with all available external service adapters. Describes what each service is for, when to prefer it, and local/production caveats.',
          inputSchema: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                enum: ['storage', 'database', 'auth', 'payments', 'messaging', 'infrastructure'],
                description: 'Filter by service category',
              },
              adapterId: {
                type: 'string',
                description: 'Get specific adapter by ID (e.g., "aws-s3", "postgresql", "clerk")',
              },
            },
          },
        },
        {
          name: 'get_adapter_config',
          description: 'Get detailed configuration for an external service adapter including required env vars, setup steps, and integration code templates.',
          inputSchema: {
            type: 'object',
            properties: {
              adapterId: {
                type: 'string',
                description: 'Adapter ID (e.g., "aws-s3", "postgresql", "clerk")',
              },
              projectPath: {
                type: 'string',
                description: 'Path to project for template generation',
              },
              includeEnvExample: {
                type: 'boolean',
                default: true,
                description: 'Include example .env entries',
              },
            },
            required: ['adapterId', 'projectPath'],
          },
        },
        {
          name: 'list_compatible_adapters',
          description: 'List adapters by compatibility level or category. Useful for finding services that work in specific environments.',
          inputSchema: {
            type: 'object',
            properties: {
              compatibility: {
                type: 'string',
                enum: ['local-only', 'local-staging', 'production-ready'],
                description: 'Filter by compatibility level',
              },
              category: {
                type: 'string',
                enum: ['storage', 'database', 'auth', 'payments', 'messaging', 'infrastructure'],
                description: 'Filter by category',
              },
            },
          },
        },
        {
          name: 'get_compatibility_matrix',
          description: 'Get a compatibility matrix showing which services work in which environments, plus recommended service combinations.',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'get_service_recommendations',
          description: 'Get recommendations for which services to use based on your scenario (MVP, Enterprise, Turkish market, etc.)',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'validate_integration',
          description: 'Validate that an external service integration is properly configured in a project by checking env vars and setup.',
          inputSchema: {
            type: 'object',
            properties: {
              adapterId: {
                type: 'string',
                description: 'Adapter ID to validate',
              },
              projectPath: {
                type: 'string',
                description: 'Path to project to validate',
              },
            },
            required: ['adapterId', 'projectPath'],
          },
        },
        // Legacy Tools
        {
          name: 'connect_external_service',
          description: 'Register and test connection to an external API service',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Service name/identifier' },
              type: { type: 'string', description: 'Service type (e.g., openai, stripe, github)' },
              url: { type: 'string', description: 'Base URL of the external service' },
              token: { type: 'string', description: 'API token/key for authentication' },
            },
            required: ['name', 'type'],
          },
        },
        {
          name: 'test_connection',
          description: 'Test connectivity to a registered external service',
          inputSchema: {
            type: 'object',
            properties: {
              serviceName: { type: 'string', description: 'Name of the service to test' },
              testEndpoint: { type: 'string', description: 'Optional specific endpoint to test' },
            },
            required: ['serviceName'],
          },
        },
        {
          name: 'list_connections',
          description: 'List all registered external service connections',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'disconnect_service',
          description: 'Remove an external service connection',
          inputSchema: {
            type: 'object',
            properties: {
              serviceName: { type: 'string' },
            },
            required: ['serviceName'],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    // ============================================================================
    // New Adapter-Based Tool Handlers
    // ============================================================================

    if (name === 'get_service_catalog') {
      try {
        const parsed = GetServiceCatalogArgsSchema.parse(args);
        let result;

        if (parsed.adapterId) {
          const adapter = getServiceCatalogById(parsed.adapterId);
          if (!adapter) {
            return {
              content: [{ type: 'text', text: JSON.stringify({ error: `Adapter not found: ${parsed.adapterId}` }) }],
              isError: true,
            };
          }
          result = { adapter };
        } else if (parsed.category) {
          const entries = getServiceCatalogByCategory(parsed.category);
          result = { category: parsed.category, adapters: entries };
        } else {
          const catalog = getServiceCatalog();
          result = { catalog };
        }

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('get_service_catalog failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'get_adapter_config') {
      try {
        const parsed = GetAdapterConfigArgsSchema.parse(args);
        const adapter = adapterRegistry.getById(parsed.adapterId);

        if (!adapter) {
          return {
            content: [{ type: 'text', text: JSON.stringify({ error: `Adapter not found: ${parsed.adapterId}` }) }],
            isError: true,
          };
        }

        const config = {
          id: adapter.id,
          name: adapter.name,
          category: adapter.category,
          compatibility: adapter.compatibility,
          serviceInfo: adapter.serviceInfo,
          envVars: adapter.envVars.map(e => ({
            name: e.name,
            description: e.description,
            required: e.required,
            defaultValue: e.defaultValue,
            sensitive: e.sensitive,
          })),
          setupSteps: adapter.setupSteps,
          testStrategy: adapter.testStrategy,
          integrationTemplate: {
            packageName: adapter.integrationTemplate.packageName,
            imports: adapter.integrationTemplate.imports,
            clientSetup: adapter.integrationTemplate.clientSetup,
            basicUsage: adapter.integrationTemplate.basicUsage,
            envExample: parsed.includeEnvExample ? adapter.integrationTemplate.envExample : undefined,
          },
          localCaveats: adapter.localCaveats,
          productionCaveats: adapter.productionCaveats,
        };

        return {
          content: [{ type: 'text', text: JSON.stringify(config, null, 2) }],
        };
      } catch (error) {
        logger.error('get_adapter_config failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'list_compatible_adapters') {
      try {
        const parsed = ListCompatibleAdaptersArgsSchema.parse(args);
        let adaptersToList = adapters;

        if (parsed.compatibility) {
          adaptersToList = adapterRegistry.getCompatible(parsed.compatibility);
        }
        if (parsed.category) {
          adaptersToList = adapterRegistry.getByCategory(parsed.category);
        }

        const result = {
          count: adaptersToList.length,
          adapters: adaptersToList.map(a => ({
            id: a.id,
            name: a.name,
            category: a.category,
            compatibility: a.compatibility,
            description: a.serviceInfo.description.slice(0, 100) + '...',
          })),
        };

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('list_compatible_adapters failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'get_compatibility_matrix') {
      try {
        const matrix = getCompatibilityMatrix();
        return {
          content: [{ type: 'text', text: JSON.stringify(matrix, null, 2) }],
        };
      } catch (error) {
        logger.error('get_compatibility_matrix failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'get_service_recommendations') {
      try {
        const recommendations = getServiceRecommendations();
        return {
          content: [{ type: 'text', text: JSON.stringify(recommendations, null, 2) }],
        };
      } catch (error) {
        logger.error('get_service_recommendations failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'validate_integration') {
      try {
        const parsed = ValidateIntegrationArgsSchema.parse(args);
        const adapter = adapterRegistry.getById(parsed.adapterId);

        if (!adapter) {
          return {
            content: [{ type: 'text', text: JSON.stringify({ error: `Adapter not found: ${parsed.adapterId}` }) }],
            isError: true,
          };
        }

        const fs = await import('fs');
        const path = await import('path');

        const missing: string[] = [];
        const found: string[] = [];
        const issues: string[] = [];

        // Check for .env file or env vars in project
        const envPath = path.join(parsed.projectPath, '.env');
        const envExamplePath = path.join(parsed.projectPath, '.env.example');

        let envContent = '';
        if (fs.existsSync(envPath)) {
          envContent = fs.readFileSync(envPath, 'utf-8');
        } else if (fs.existsSync(envExamplePath)) {
          envContent = fs.readFileSync(envExamplePath, 'utf-8');
        }

        // Check required env vars
        for (const envVar of adapter.envVars) {
          if (envVar.required) {
            if (envContent.includes(envVar.name)) {
              found.push(envVar.name);
            } else {
              missing.push(envVar.name);
            }
          }
        }

        // Check for integration code
        const hasIntegration = fs.existsSync(path.join(parsed.projectPath, 'src', 'lib', `${adapter.id}.ts`)) ||
          fs.existsSync(path.join(parsed.projectPath, 'src', 'services', `${adapter.id}.ts`)) ||
          fs.existsSync(path.join(parsed.projectPath, 'lib', `${adapter.id}.ts`));

        if (!hasIntegration) {
          issues.push('Integration code not found in src/lib, src/services, or lib directories');
        }

        const isValid = missing.length === 0 && issues.length === 0;

        return {
          content: [{ type: 'text', text: JSON.stringify({
            adapterId: adapter.id,
            adapterName: adapter.name,
            valid: isValid,
            missingEnvVars: missing,
            foundEnvVars: found,
            issues: issues,
            verificationSteps: adapter.verification.map(v => v.description),
          }, null, 2) }],
          isError: !isValid,
        };
      } catch (error) {
        logger.error('validate_integration failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    // ============================================================================
    // Legacy Tool Handlers
    // ============================================================================

    if (name === 'connect_external_service') {
      const connection: ExternalServiceConnection = {
        id: crypto.randomUUID(),
        name: args.name,
        type: args.type,
        url: args.url,
        token: args.token,
        status: 'disconnected',
      };

      // Test the connection if URL is provided
      if (connection.url) {
        try {
          const response = await httpAdapter.request({
            endpoint: connection.url,
            method: 'GET',
            headers: connection.token ? { Authorization: `Bearer ${connection.token}` } : undefined,
          });

          connection.status = response.status >= 200 && response.status < 300 ? 'connected' : 'error';
          connection.lastChecked = new Date();
          logger.info('External service connection tested', { name: args.name, status: connection.status });
        } catch (error) {
          connection.status = 'error';
          connection.lastChecked = new Date();
          logger.error('External service connection failed', { name: args.name, error });
        }
      }

      connections.set(args.name, connection);

      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, connection }, null, 2) }],
      };
    }

    if (name === 'test_connection') {
      const connection = connections.get(args.serviceName);
      if (!connection) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'Service not found' }) }],
          isError: true,
        };
      }

      if (!connection.url) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'No URL configured for service' }) }],
          isError: true,
        };
      }

      try {
        const response = await httpAdapter.request({
          endpoint: connection.url + (args.testEndpoint || ''),
          method: 'GET',
          headers: connection.token ? { Authorization: `Bearer ${connection.token}` } : undefined,
        });

        connection.status = response.status >= 200 && response.status < 300 ? 'connected' : 'error';
        connection.lastChecked = new Date();

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                status: connection.status,
                responseTime: response.duration,
                httpStatus: response.status,
              }, null, 2),
            },
          ],
        };
      } catch (error) {
        connection.status = 'error';
        connection.lastChecked = new Date();
        return {
          content: [{ type: 'text', text: JSON.stringify({ status: 'error', error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'list_connections') {
      return {
        content: [{ type: 'text', text: JSON.stringify({ connections: Array.from(connections.values()) }, null, 2) }],
      };
    }

    if (name === 'disconnect_service') {
      const deleted = connections.delete(args.serviceName);
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: deleted }) }],
      };
    }

    return {
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      isError: true,
    };
  });

  logger.info('External service adapter tools registered');
}
