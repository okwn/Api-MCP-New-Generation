import * as fs from 'fs';
import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';
import { testRunner } from '../core/test-runner.js';
import { readinessInspector } from '../core/readiness-inspector.js';

const RunApiTestsArgsSchema = z.object({
  projectPath: z.string().describe('Path to the API project'),
  testType: z.enum(['unit', 'route', 'integration', 'smoke', 'env-validation', 'contract', 'webhook', 'all'])
    .default('all')
    .describe('Type of tests to run'),
  coverage: z.boolean().default(false).describe('Generate coverage report'),
  watch: z.boolean().default(false).describe('Run in watch mode'),
  testName: z.string().optional().describe('Filter tests by name'),
  reporter: z.enum(['spec', 'json', 'verbose']).default('spec').describe('Test reporter'),
});

const CreateMockServerArgsSchema = z.object({
  name: z.string().default('mock-api').describe('Name for the mock server'),
  port: z.number().default(3333).describe('Port for mock server'),
  routes: z.array(z.object({
    path: z.string().describe('Route path'),
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).describe('HTTP method'),
    response: z.object({
      status: z.number().default(200),
      body: z.unknown().describe('Response body'),
      headers: z.record(z.string()).optional(),
    }),
    delay: z.number().optional().describe('Response delay in ms'),
  })).describe('Routes to mock'),
  latency: z.number().optional().describe('Global latency for all routes'),
});

const InspectReadinessArgsSchema = z.object({
  projectPath: z.string().describe('Path to the project to inspect'),
});

const GenerateTestFilesArgsSchema = z.object({
  projectPath: z.string().describe('Path to the project'),
  includeUnit: z.boolean().default(true).describe('Include unit test templates'),
  includeRoute: z.boolean().default(true).describe('Include route test templates'),
  includeIntegration: z.boolean().default(true).describe('Include integration test templates'),
  includeSmoke: z.boolean().default(true).describe('Include smoke test templates'),
  includeEnvValidation: z.boolean().default(true).describe('Include env validation test templates'),
  includeContract: z.boolean().default(false).describe('Include contract test templates'),
  includeWebhook: z.boolean().default(false).describe('Include webhook test templates'),
});

const StopMockServerArgsSchema = z.object({
  pid: z.number().describe('Process ID of mock server to stop'),
});

export function registerTestingTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'run_api_tests',
          description: 'Run API tests using Vitest. Supports unit tests, route tests, integration tests, smoke tests, env validation tests, contract tests, and webhook tests.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Path to the API project',
              },
              testType: {
                type: 'string',
                enum: ['unit', 'route', 'integration', 'smoke', 'env-validation', 'contract', 'webhook', 'all'],
                default: 'all',
                description: 'Type of tests to run',
              },
              coverage: {
                type: 'boolean',
                default: false,
                description: 'Generate coverage report',
              },
              watch: {
                type: 'boolean',
                default: false,
                description: 'Run in watch mode',
              },
              testName: {
                type: 'string',
                description: 'Filter tests by name (grep pattern)',
              },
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
              name: {
                type: 'string',
                default: 'mock-api',
                description: 'Name for the mock server',
              },
              port: {
                type: 'number',
                default: 3333,
                description: 'Port for mock server',
              },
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
              latency: {
                type: 'number',
                description: 'Global latency for all routes in ms',
              },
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
              projectPath: {
                type: 'string',
                description: 'Path to the project to inspect',
              },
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
              projectPath: {
                type: 'string',
                description: 'Path to the project',
              },
              includeUnit: {
                type: 'boolean',
                default: true,
                description: 'Include unit test templates',
              },
              includeRoute: {
                type: 'boolean',
                default: true,
                description: 'Include route test templates',
              },
              includeIntegration: {
                type: 'boolean',
                default: true,
                description: 'Include integration test templates',
              },
              includeSmoke: {
                type: 'boolean',
                default: true,
                description: 'Include smoke test templates',
              },
              includeEnvValidation: {
                type: 'boolean',
                default: true,
                description: 'Include env validation test templates',
              },
              includeContract: {
                type: 'boolean',
                default: false,
                description: 'Include contract test templates',
              },
              includeWebhook: {
                type: 'boolean',
                default: false,
                description: 'Include webhook test templates',
              },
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
              pid: {
                type: 'number',
                description: 'Process ID of mock server to stop',
              },
            },
            required: ['pid'],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === 'run_api_tests') {
      try {
        const parsed = RunApiTestsArgsSchema.parse(args);
        logger.info('Running API tests', { projectPath: parsed.projectPath, testType: parsed.testType });

        // Check if project has vitest configured
        const hasVitest = checkVitestConfig(parsed.projectPath);
        if (!hasVitest) {
          // Generate test files first
          testRunner.generateTestFiles(parsed.projectPath);
        }

        const result = await testRunner.runTests({
          projectPath: parsed.projectPath,
          testType: parsed.testType,
          coverage: parsed.coverage,
          watch: parsed.watch,
          testName: parsed.testName,
          reporter: parsed.reporter,
        });

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          isError: result.status === 'error',
        };
      } catch (error) {
        logger.error('run_api_tests failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'create_mock_server') {
      try {
        const parsed = CreateMockServerArgsSchema.parse(args);
        const routesWithBody = parsed.routes.map(r => ({
          path: r.path,
          method: r.method,
          response: {
            status: r.response.status,
            body: r.response.body ?? {},
            headers: r.response.headers,
          },
          delay: r.delay,
        }));
        const result = await testRunner.createMockServer({
          name: parsed.name,
          port: parsed.port,
          routes: routesWithBody,
          latency: parsed.latency,
        });

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('create_mock_server failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'inspect_project_api_readiness') {
      try {
        const parsed = InspectReadinessArgsSchema.parse(args);
        const result = await readinessInspector.inspect(parsed.projectPath);

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          isError: result.status === 'error',
        };
      } catch (error) {
        logger.error('inspect_project_api_readiness failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'generate_test_files') {
      try {
        const parsed = GenerateTestFilesArgsSchema.parse(args);
        const createdFiles = testRunner.generateTestFiles(parsed.projectPath, {
          includeUnit: parsed.includeUnit,
          includeRoute: parsed.includeRoute,
          includeIntegration: parsed.includeIntegration,
          includeSmoke: parsed.includeSmoke,
          includeEnvValidation: parsed.includeEnvValidation,
          includeContract: parsed.includeContract,
          includeWebhook: parsed.includeWebhook,
        });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              status: 'success',
              message: `Generated ${createdFiles.length} test files`,
              data: {
                filesCreated: createdFiles,
                count: createdFiles.length,
              },
            }, null, 2),
          }],
        };
      } catch (error) {
        logger.error('generate_test_files failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'stop_mock_server') {
      try {
        const parsed = StopMockServerArgsSchema.parse(args);
        testRunner.stopMockServer(parsed.pid);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              status: 'success',
              message: `Mock server ${parsed.pid} stopped`,
            }),
          }],
        };
      } catch (error) {
        logger.error('stop_mock_server failed', { error });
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

  logger.info('Testing tools registered');
}

// Helper to check vitest configuration
function checkVitestConfig(projectPath: string): boolean {
  const patterns = [
    'vitest.config.ts',
    'vitest.config.js',
    'vite.config.ts',
    'package.json',
  ];

  for (const pattern of patterns) {
    const fullPath = `${projectPath}/${pattern}`;
    if (fs.existsSync(fullPath)) {
      if (pattern === 'package.json') {
        const pkg = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
        return !!(pkg.devDependencies?.vitest || pkg.dependencies?.vitest);
      }
      return true;
    }
  }

  return false;
}
