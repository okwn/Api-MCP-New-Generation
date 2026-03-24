import * as fs from 'fs';
import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';
import { integrationAnalyzer } from '../core/integration-analyzer.js';
import { integrationExecutor } from '../core/integration-executor.js';

const AttachApiArgsSchema = z.object({
  projectPath: z.string().describe('Path to the existing project'),
  mode: z.enum(['standalone-server', 'monorepo-apps-api', 'colocated', 'external-backend', 'auto'])
    .default('auto')
    .describe('Integration mode (auto-detects if not specified)'),
  includeApiClient: z.boolean().default(true).describe('Include frontend API client'),
  includeEnvExamples: z.boolean().default(true).describe('Include environment examples'),
  includeErrorBoundary: z.boolean().default(true).describe('Include React error boundary (if React detected)'),
  apiTemplate: z.enum(['express', 'fastify', 'hono']).default('express').describe('API template'),
  dryRun: z.boolean().default(false).describe('Generate plan without executing'),
  createBackup: z.boolean().default(true).describe('Create backup of existing files'),
  executePlan: z.boolean().default(false).describe('Execute the plan after generating'),
});

const AnalyzeProjectArgsSchema = z.object({
  projectPath: z.string().describe('Path to the project to analyze'),
});

const GeneratePlanArgsSchema = z.object({
  projectPath: z.string().describe('Path to the project'),
  mode: z.enum(['standalone-server', 'monorepo-apps-api', 'colocated', 'external-backend', 'auto'])
    .default('auto'),
  includeApiClient: z.boolean().default(true),
  includeEnvExamples: z.boolean().default(true),
  includeErrorBoundary: z.boolean().default(true),
  apiTemplate: z.enum(['express', 'fastify', 'hono']).default('express'),
});

export function registerProjectIntegrationTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'attach_api_to_project',
          description: 'Attach an API service to an existing project. Analyzes project structure, determines integration mode, generates a plan, and optionally executes the integration with verification.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Path to the existing project',
              },
              mode: {
                type: 'string',
                enum: ['standalone-server', 'monorepo-apps-api', 'colocated', 'external-backend', 'auto'],
                default: 'auto',
                description: 'Integration mode (auto-detects if not specified)',
              },
              includeApiClient: {
                type: 'boolean',
                default: true,
                description: 'Include frontend API client',
              },
              includeEnvExamples: {
                type: 'boolean',
                default: true,
                description: 'Include environment examples',
              },
              includeErrorBoundary: {
                type: 'boolean',
                default: true,
                description: 'Include React error boundary (if React detected)',
              },
              apiTemplate: {
                type: 'string',
                enum: ['express', 'fastify', 'hono'],
                default: 'express',
                description: 'API template',
              },
              dryRun: {
                type: 'boolean',
                default: false,
                description: 'Generate plan without executing',
              },
              createBackup: {
                type: 'boolean',
                default: true,
                description: 'Create backup of existing files',
              },
              executePlan: {
                type: 'boolean',
                default: false,
                description: 'Execute the plan after generating',
              },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'analyze_project',
          description: 'Analyze an existing project to determine API integration opportunities and recommended integration mode.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Path to the project to analyze',
              },
            },
            required: ['projectPath'],
          },
        },
        {
          name: 'generate_integration_plan',
          description: 'Generate an integration plan for attaching an API to a project without executing it.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Path to the project',
              },
              mode: {
                type: 'string',
                enum: ['standalone-server', 'monorepo-apps-api', 'colocated', 'external-backend', 'auto'],
                default: 'auto',
              },
              includeApiClient: {
                type: 'boolean',
                default: true,
              },
              includeEnvExamples: {
                type: 'boolean',
                default: true,
              },
              includeErrorBoundary: {
                type: 'boolean',
                default: true,
              },
              apiTemplate: {
                type: 'string',
                enum: ['express', 'fastify', 'hono'],
                default: 'express',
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

    if (name === 'analyze_project') {
      try {
        const parsed = AnalyzeProjectArgsSchema.parse(args);
        const analysis = await integrationAnalyzer.analyze(parsed.projectPath);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              status: 'success',
              data: {
                analysis,
                summary: {
                  mode: analysis.mode,
                  confidence: analysis.confidence,
                  recommendedLocation: analysis.recommendedLocation,
                  detectedFrameworks: analysis.detectedFrameworks,
                  conflicts: analysis.conflicts,
                  riskLevel: analysis.risks.length > 0
                    ? analysis.risks.reduce((max, r) => {
                        const order: Record<string, number> = { low: 0, medium: 1, high: 2 };
                        return order[r.level] > order[max] ? r.level : max;
                      }, 'low')
                    : 'none',
                },
              },
            }, null, 2),
          }],
        };
      } catch (error) {
        logger.error('analyze_project failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'generate_integration_plan') {
      try {
        const parsed = GeneratePlanArgsSchema.parse(args);
        const analysis = await integrationAnalyzer.analyze(parsed.projectPath);

        const mode = parsed.mode === 'auto' ? analysis.mode : parsed.mode as any;
        analysis.mode = mode;

        const plan = integrationAnalyzer.generatePlan(parsed.projectPath, analysis, {
          includeApiClient: parsed.includeApiClient,
          includeEnvExamples: parsed.includeEnvExamples,
          includeErrorBoundary: parsed.includeErrorBoundary,
          apiTemplate: parsed.apiTemplate,
        });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              status: 'success',
              data: {
                analysis,
                plan,
                summary: {
                  filesToCreate: plan.filesToCreate.length,
                  filesToModify: plan.filesToModify.length,
                  dependenciesToInstall: plan.dependenciesToInstall.length,
                  scriptsToAdd: plan.scriptsToAdd.length,
                  risks: plan.risks.length,
                },
              },
            }, null, 2),
          }],
        };
      } catch (error) {
        logger.error('generate_integration_plan failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'attach_api_to_project') {
      try {
        const parsed = AttachApiArgsSchema.parse(args);

        logger.info('Starting API attachment', { projectPath: parsed.projectPath });

        // Step 1: Analyze the project
        const analysis = await integrationAnalyzer.analyze(parsed.projectPath);

        // Step 2: Determine mode
        const mode = parsed.mode === 'auto' ? analysis.mode : parsed.mode as any;
        analysis.mode = mode;

        // Step 3: Generate plan
        const plan = integrationAnalyzer.generatePlan(parsed.projectPath, analysis, {
          includeApiClient: parsed.includeApiClient,
          includeEnvExamples: parsed.includeEnvExamples,
          includeErrorBoundary: parsed.includeErrorBoundary,
          apiTemplate: parsed.apiTemplate,
        });

        // Step 4: If dry run, return plan only
        if (parsed.dryRun) {
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                status: 'success',
                message: 'Dry run - no changes made',
                data: {
                  analysis,
                  plan,
                  changeReport: {
                    filesCreated: [],
                    filesModified: [],
                    dependenciesInstalled: [],
                    scriptsAdded: [],
                    totalChanges: 0,
                  },
                  diffSummary: { additions: 0, modifications: 0, deletions: 0 },
                  rollbackNotes: plan.rollbackNotes,
                  nextRecommendedTests: plan.nextRecommendedTests,
                },
              }, null, 2),
            }],
          };
        }

        // Step 5: Execute if requested
        if (parsed.executePlan) {
          const result = await integrationExecutor.execute({
            projectPath: parsed.projectPath,
            analysis,
            plan,
            createBackup: parsed.createBackup,
          });

          // Generate rollback script
          const rollbackScript = integrationExecutor.generateRollbackScript({
            projectPath: parsed.projectPath,
            analysis,
            plan,
          });

          // Add rollback script path to result
          const rollbackPath = `${parsed.projectPath}/.integration-rollback.sh`;
          fs.writeFileSync(rollbackPath, rollbackScript);

          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                ...result,
                data: {
                  ...result.data,
                  rollbackScript: rollbackPath,
                },
              }, null, 2),
            }],
            isError: result.status === 'error',
          };
        }

        // Step 6: Return plan for review
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              status: 'success',
              message: 'Plan generated - set executePlan: true to execute',
              data: {
                analysis,
                plan,
                summary: {
                  filesToCreate: plan.filesToCreate.length,
                  filesToModify: plan.filesToModify.length,
                  dependenciesToInstall: plan.dependenciesToInstall.length,
                  scriptsToAdd: plan.scriptsToAdd.length,
                  risks: plan.risks.length,
                },
                rollbackNotes: plan.rollbackNotes,
                nextRecommendedTests: plan.nextRecommendedTests,
              },
            }, null, 2),
          }],
        };
      } catch (error) {
        logger.error('attach_api_to_project failed', { error });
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

  logger.info('Project integration tools registered');
}
