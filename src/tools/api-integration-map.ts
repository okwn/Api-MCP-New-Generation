/**
 * API Integration Map MCP Tools
 *
 * Tools for generating comprehensive maps of API integrations within a project,
 * including endpoints, external services, auth dependencies, webhooks, and more.
 */

import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';
import {
  generateApiIntegrationMap,
  formatAsJson,
  formatAsMarkdown,
  formatAsMermaid,
  ApiIntegrationMap,
} from '../core/api-integration-map.js';

// ============================================================================
// Tool Schemas
// ============================================================================

const GenerateApiIntegrationMapArgsSchema = z.object({
  projectPath: z.string().describe('Path to the project directory to analyze'),
  includeTests: z.boolean().default(true).describe('Include test files in analysis'),
  includeOptionals: z.boolean().default(true).describe('Include optional dependencies'),
  outputFormat: z.enum(['json', 'markdown', 'mermaid']).default('json').describe('Output format'),
});

// ============================================================================
// Tool Registration
// ============================================================================

export function registerApiIntegrationMapTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'generate_api_integration_map',
          description: 'Generate a comprehensive map of all API-related connections in a project including endpoints, external services, auth dependencies, webhooks, notifications, env vars, and test coverage.',
          inputSchema: {
            type: 'object',
            properties: {
              projectPath: {
                type: 'string',
                description: 'Path to the project directory to analyze',
              },
              includeTests: {
                type: 'boolean',
                default: true,
                description: 'Include test files in the analysis',
              },
              includeOptionals: {
                type: 'boolean',
                default: true,
                description: 'Include optional dependencies in the analysis',
              },
              outputFormat: {
                type: 'string',
                enum: ['json', 'markdown', 'mermaid'],
                default: 'json',
                description: 'Output format for the integration map',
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

    if (name === 'generate_api_integration_map') {
      try {
        const parsed = GenerateApiIntegrationMapArgsSchema.parse(args);

        logger.info('Generating API integration map', {
          projectPath: parsed.projectPath,
          includeTests: parsed.includeTests,
          includeOptionals: parsed.includeOptionals,
        });

        const map: ApiIntegrationMap = await generateApiIntegrationMap(
          parsed.projectPath,
          {
            includeTests: parsed.includeTests,
            includeOptionals: parsed.includeOptionals,
          }
        );

        let output: string;
        switch (parsed.outputFormat) {
          case 'markdown':
            output = formatAsMarkdown(map);
            break;
          case 'mermaid':
            output = formatAsMermaid(map);
            break;
          case 'json':
          default:
            output = formatAsJson(map);
            break;
        }

        return {
          content: [{ type: 'text', text: output }],
        };
      } catch (error: any) {
        logger.error('generate_api_integration_map failed', { error: error.message });

        // Provide helpful error messages based on error type
        if (error.message?.includes('Project path does not exist')) {
          return {
            content: [{ type: 'text', text: JSON.stringify({
              error: 'Project path does not exist',
              details: 'Please verify the path is correct and the directory exists.',
            }, null, 2) }],
            isError: true,
          };
        }

        return {
          content: [{ type: 'text', text: JSON.stringify({ error: error.message }, null, 2) }],
          isError: true,
        };
      }
    }

    return {
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      isError: true,
    };
  });

  logger.info('API integration map tools registered');
}
