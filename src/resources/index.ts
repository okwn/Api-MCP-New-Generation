import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';

export * from './documentation.js';

export function registerProjectResources(server: Server): void {
  // Additional project-specific resources registered here
  logger.debug('Project resources registered');
}

export function registerProcessResources(server: Server): void {
  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        {
          uri: 'api://processes',
          name: 'Running Processes',
          description: 'Currently running processes managed by the MCP server',
          mimeType: 'application/json',
        },
        {
          uri: 'api://health',
          name: 'Server Health',
          description: 'Current server health status',
          mimeType: 'application/json',
        },
      ],
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const uri = request.params.uri;

    if (uri === 'api://processes') {
      return {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify({ running: [], message: 'Process tracking available via diagnostics' }),
          },
        ],
      };
    }

    if (uri === 'api://health') {
      const { healthValidator } = await import('../core/validation.js');
      const health = await healthValidator.validate();
      return {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify(health),
          },
        ],
      };
    }

    return { contents: [] };
  });

  logger.debug('Process resources registered');
}
