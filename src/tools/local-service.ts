import * as fs from 'fs';
import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';
import { ApiServiceGenerator } from '../core/api-service-generator.js';
import { EnvTemplateGenerator } from '../core/env-template-generator.js';
import { LocalApiRunner } from '../core/local-api-runner.js';

const CreateApiServiceArgsSchema = z.object({
  projectPath: z.string().describe('Target project path where to create the API service'),
  template: z.enum(['express', 'fastify', 'hono']).default('express').describe('API framework template'),
  name: z.string().default('api-service').describe('Service name'),
  port: z.number().default(3000).describe('Port number for the API server'),
  generateOpenApi: z.boolean().default(true).describe('Whether to generate OpenAPI specification'),
  apiVersion: z.string().default('/api/v1').describe('API version base path'),
});

const GenerateEnvTemplateArgsSchema = z.object({
  projectPath: z.string().describe('Target project path'),
  serviceName: z.string().default('api-service').describe('Service name for comments'),
  port: z.number().default(3000).describe('Default port'),
  generateAll: z.boolean().default(false).describe('Generate all env types (local, test, staging, production)'),
});

const RunLocalApiArgsSchema = z.object({
  projectPath: z.string().describe('Path to the API project'),
  port: z.number().optional().describe('Override port (reads from config if not provided)'),
  command: z.enum(['npm', 'pnpm', 'node']).optional().describe('Package manager or node'),
  script: z.string().optional().describe('Script to run (default: dev)'),
});

const StopLocalApiArgsSchema = z.object({});

const GenerateOpenApiStubArgsSchema = z.object({
  projectPath: z.string().describe('Target project path'),
  title: z.string().default('API').describe('OpenAPI title'),
  version: z.string().default('1.0.0').describe('API version'),
  basePath: z.string().default('/api/v1').describe('Base path for API routes'),
  port: z.number().default(3000).describe('Server port'),
});

export function registerLocalServiceTools(server: Server): void {
  const apiGenerator = new ApiServiceGenerator();
  const envGenerator = new EnvTemplateGenerator();
  const apiRunner = new LocalApiRunner();

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'create_api_service',
          description: 'Create a new API service structure with routes, controllers, services, and middleware. Detects existing backends and avoids conflicts.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Target project path where to create the API service',
              },
              template: {
                type: 'string',
                enum: ['express', 'fastify', 'hono'],
                default: 'express',
                description: 'API framework template',
              },
              name: {
                type: 'string',
                default: 'api-service',
                description: 'Service name',
              },
              port: {
                type: 'number',
                default: 3000,
                description: 'Port number for the API server',
              },
              generateOpenApi: {
                type: 'boolean',
                default: true,
                description: 'Whether to generate OpenAPI specification',
              },
              apiVersion: {
                type: 'string',
                default: '/api/v1',
                description: 'API version base path',
              },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'generate_env_template',
          description: 'Generate environment variable templates for local, test, staging, and production environments with clear separation of required and optional variables.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Target project path',
              },
              serviceName: {
                type: 'string',
                default: 'api-service',
                description: 'Service name for comments',
              },
              port: {
                type: 'number',
                default: 3000,
                description: 'Default port',
              },
              generateAll: {
                type: 'boolean',
                default: false,
                description: 'Generate all env types (local, test, staging, production)',
              },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'run_local_api',
          description: 'Start the API server locally, verify port is reachable, perform smoke tests, and return logs and status.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Path to the API project',
              },
              port: {
                type: 'number',
                description: 'Override port',
              },
              command: {
                type: 'string',
                enum: ['npm', 'pnpm', 'node'],
                description: 'Package manager or node',
              },
              script: {
                type: 'string',
                description: 'Script to run (default: dev)',
              },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'stop_local_api',
          description: 'Stop the locally running API server',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'get_local_api_status',
          description: 'Get the current status of the local API server',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'generate_openapi_stub',
          description: 'Generate an OpenAPI specification stub for the project',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Target project path',
              },
              title: {
                type: 'string',
                default: 'API',
                description: 'OpenAPI title',
              },
              version: {
                type: 'string',
                default: '1.0.0',
                description: 'API version',
              },
              basePath: {
                type: 'string',
                default: '/api/v1',
                description: 'Base path for API routes',
              },
              port: {
                type: 'number',
                default: 3000,
                description: 'Server port',
              },
            },
            required: ['projectPath'],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === 'create_api_service') {
      try {
        const parsed = CreateApiServiceArgsSchema.parse(args);
        const result = await apiGenerator.createService({
          projectPath: parsed.projectPath,
          template: parsed.template,
          name: parsed.name,
          port: parsed.port,
          generateOpenApi: parsed.generateOpenApi,
          apiVersion: parsed.apiVersion,
        });

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          isError: result.status === 'error',
        };
      } catch (error) {
        logger.error('create_api_service failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'generate_env_template') {
      try {
        const parsed = GenerateEnvTemplateArgsSchema.parse(args);
        const result = await envGenerator.generate({
          projectPath: parsed.projectPath,
          serviceName: parsed.serviceName,
          port: parsed.port,
          generateAll: parsed.generateAll,
        });

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          isError: result.status === 'error',
        };
      } catch (error) {
        logger.error('generate_env_template failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'run_local_api') {
      try {
        const parsed = RunLocalApiArgsSchema.parse(args);

        // Read port from config if not provided
        let port = parsed.port;
        if (!port) {
          const configPath = `${parsed.projectPath}/src/config/index.ts`;
          if (fs.existsSync(configPath)) {
            const configContent = fs.readFileSync(configPath, 'utf-8');
            const portMatch = configContent.match(/port:\s*parseInt\(.*?'(\d+)'/);
            if (portMatch) {
              port = parseInt(portMatch[1], 10);
            }
          }
        }
        port = port || 3000;

        const result = await apiRunner.start({
          projectPath: parsed.projectPath,
          port,
          command: parsed.command,
          script: parsed.script,
        });

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          isError: result.status === 'error',
        };
      } catch (error) {
        logger.error('run_local_api failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'stop_local_api') {
      try {
        const result = await apiRunner.stop();
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('stop_local_api failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'get_local_api_status') {
      const status = apiRunner.getStatus();
      return {
        content: [{ type: 'text', text: JSON.stringify(status, null, 2) }],
      };
    }

    if (name === 'generate_openapi_stub') {
      try {
        const parsed = GenerateOpenApiStubArgsSchema.parse(args);

        const openapi = {
          openapi: '3.0.0',
          info: {
            title: parsed.title,
            version: parsed.version,
            description: `API specification generated by api-mcp-new-generation`,
          },
          servers: [
            { url: `http://localhost:${parsed.port}`, description: 'Local server' },
          ],
          paths: {
            '/health': {
              get: {
                summary: 'Health check',
                responses: {
                  '200': { description: 'Service is healthy' },
                  '503': { description: 'Service is unhealthy' },
                },
              },
            },
            '/ready': {
              get: {
                summary: 'Readiness check',
                responses: {
                  '200': { description: 'Service is ready' },
                  '503': { description: 'Service is not ready' },
                },
              },
            },
            [`${parsed.basePath}/status`]: {
              get: {
                summary: 'API status',
                responses: {
                  '200': { description: 'API is operational' },
                },
              },
            },
            [`${parsed.basePath}/echo`]: {
              post: {
                summary: 'Echo endpoint',
                requestBody: {
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        properties: {
                          message: { type: 'string' },
                          data: { type: 'object' },
                        },
                      },
                    },
                  },
                },
                responses: {
                  '200': { description: 'Echo response' },
                  '400': { description: 'Invalid request' },
                },
              },
            },
          },
        };

        const docsDir = `${parsed.projectPath}/docs`;
        if (!fs.existsSync(docsDir)) {
          fs.mkdirSync(docsDir, { recursive: true });
        }

        fs.writeFileSync(
          `${docsDir}/openapi.json`,
          JSON.stringify(openapi, null, 2)
        );

        const result = {
          status: 'success' as const,
          message: 'OpenAPI stub generated',
          data: {
            filePath: `${docsDir}/openapi.json`,
            endpoints: Object.keys(openapi.paths),
          },
        };

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('generate_openapi_stub failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    return {
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      isError: true,
    };
  });

  logger.info('Local service tools registered');
}
