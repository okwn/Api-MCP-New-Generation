import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';
import { RegistryManager } from '../core/registry.js';
import { healthValidator, HealthValidationResult, DiagnosticsResult } from '../core/validation.js';

const registryManager = new RegistryManager();

export { registryManager };

const DiagnosticsArgsSchema = z.object({
  mode: z.enum(['health', 'full']).default('full'),
});

const ProjectDetectionArgsSchema = z.object({
  workspacePath: z.string().describe('Path to the workspace to analyze'),
});

const RunProcessArgsSchema = z.object({
  command: z.string().describe('Command to run (npm, pnpm, node, npx)'),
  args: z.array(z.string()).optional().describe('Command arguments'),
  cwd: z.string().optional().describe('Working directory'),
  timeout: z.number().optional().describe('Timeout in milliseconds'),
  env: z.record(z.string()).optional().describe('Environment variables'),
});

export function registerDiagnosticsTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'server_health',
          description: 'Run health validation checks including env vars, workspace, node compatibility, and adapter registration',
          inputSchema: {
            type: 'object',
            properties: {
              mode: {
                type: 'string',
                enum: ['health', 'full'],
                default: 'full',
                description: 'Validation mode: health (quick) or full (comprehensive)',
              },
            },
          },
        },
        {
          name: 'server_diagnostics',
          description: 'Get comprehensive diagnostics including loaded tools, prompts, resources, and missing integrations',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'detect_project',
          description: 'Inspect a target workspace and identify project type, frameworks, and configuration',
          inputSchema: {
            type: 'object',
            properties: {
              workspacePath: {
                type: 'string',
                description: 'Path to the workspace to analyze',
              },
            },
            required: ['workspacePath'],
          },
        },
        {
          name: 'run_process',
          description: 'Safely run npm scripts, pnpm scripts, node commands, or test commands',
          inputSchema: {
            type: 'object',
            properties: {
              command: {
                type: 'string',
                description: 'Command to run (npm, pnpm, node, npx)',
              },
              args: {
                type: 'array',
                items: { type: 'string' },
                description: 'Command arguments',
              },
              cwd: {
                type: 'string',
                description: 'Working directory',
              },
              timeout: {
                type: 'number',
                description: 'Timeout in milliseconds (default: 60000)',
              },
              env: {
                type: 'object',
                description: 'Environment variables to set',
              },
            },
            required: ['command'],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === 'server_health') {
      try {
        const result = await healthValidator.validate();
        const formatted = formatHealthResult(result);

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('Health check failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'server_diagnostics') {
      try {
        const result = await healthValidator.getDiagnostics(registryManager);

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('Diagnostics failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'detect_project') {
      try {
        const { projectDetector } = await import('../core/project-detector.js');
        const parsed = ProjectDetectionArgsSchema.parse(args);
        const result = await projectDetector.detect(parsed.workspacePath);

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('Project detection failed', { error });
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'run_process') {
      try {
        const { processRunner } = await import('../core/process-runner.js');
        const parsed = RunProcessArgsSchema.parse(args);

        const result = await processRunner.run(parsed.command, parsed.args || [], {
          cwd: parsed.cwd,
          timeout: parsed.timeout,
          env: parsed.env,
        });

        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        logger.error('Process execution failed', { error });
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

  logger.info('Diagnostics tools registered');
}

function formatHealthResult(result: HealthValidationResult): string {
  const lines: string[] = [
    `=== Server Health Report ===`,
    `Status: ${result.status.toUpperCase()}`,
    `Timestamp: ${result.timestamp}`,
    `Version: ${result.version}`,
    `Node: ${result.nodeVersion}`,
    `Platform: ${result.platform}/${result.arch}`,
    `Uptime: ${Math.round(result.uptime)}ms`,
    ``,
    `--- Checks ---`,
  ];

  for (const [category, checks] of Object.entries(result.checks)) {
    lines.push(`\n[${category}]`);
    for (const check of checks) {
      const icon = check.passed ? '✓' : check.severity === 'critical' ? '✗' : '!';
      lines.push(`  ${icon} ${check.name}: ${check.message}`);
    }
  }

  if (result.warnings.length > 0) {
    lines.push(`\n--- Warnings ---`);
    for (const warning of result.warnings) {
      lines.push(`  ! ${warning}`);
    }
  }

  return lines.join('\n');
}
