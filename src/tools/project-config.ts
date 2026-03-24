import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { ProjectConfigSchema } from '../core/types.js';
import { logger } from '../core/logger.js';
import { restApiTemplate } from '../templates/rest-api-template.js';

const projectConfigs = new Map<string, z.infer<typeof ProjectConfigSchema>>();

export function registerProjectConfigTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'create_project_config',
          description: 'Create a new API project configuration with endpoints and authentication',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Project name' },
              baseUrl: { type: 'string', description: 'Base URL for the API' },
              apiPrefix: { type: 'string', description: 'API prefix (e.g., /api/v1)' },
              auth: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['none', 'bearer', 'basic', 'api-key'] },
                  token: { type: 'string' },
                  username: { type: 'string' },
                  password: { type: 'string' },
                  apiKeyHeader: { type: 'string' },
                },
              },
              endpoints: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    url: { type: 'string' },
                    method: { type: 'string' },
                    description: { type: 'string' },
                  },
                },
              },
            },
            required: ['name'],
          },
        },
        {
          name: 'get_project_config',
          description: 'Retrieve a saved project configuration',
          inputSchema: {
            type: 'object',
            properties: {
              projectName: { type: 'string', description: 'Name of the project to retrieve' },
            },
            required: ['projectName'],
          },
        },
        {
          name: 'list_projects',
          description: 'List all configured API projects',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'generate_template_project',
          description: 'Generate a project configuration from a template',
          inputSchema: {
            type: 'object',
            properties: {
              template: { type: 'string', default: 'rest-api' },
              name: { type: 'string', description: 'Project name' },
              baseUrl: { type: 'string', description: 'Base URL for the API' },
            },
            required: ['name'],
          },
        },
        {
          name: 'delete_project',
          description: 'Remove a project configuration',
          inputSchema: {
            type: 'object',
            properties: {
              projectName: { type: 'string' },
            },
            required: ['projectName'],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === 'create_project_config') {
      try {
        const config = ProjectConfigSchema.parse(args);
        projectConfigs.set(config.name, config);
        logger.info('Project config created', { name: config.name });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ success: true, project: config }, null, 2),
            },
          ],
        };
      } catch (error) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'get_project_config') {
      const config = projectConfigs.get(args.projectName);
      if (!config) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'Project not found' }) }],
          isError: true,
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(config, null, 2) }],
      };
    }

    if (name === 'list_projects') {
      const projects = Array.from(projectConfigs.keys());
      return {
        content: [{ type: 'text', text: JSON.stringify({ projects }, null, 2) }],
      };
    }

    if (name === 'generate_template_project') {
      const templateId = args.template || 'rest-api';
      if (templateId !== 'rest-api') {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: `Unknown template: ${templateId}` }) }],
          isError: true,
        };
      }

      const config = restApiTemplate.generate({
        name: args.name,
        baseUrl: args.baseUrl,
      });

      projectConfigs.set(config.name, config);
      logger.info('Template project generated', { name: config.name, template: templateId });

      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, project: config }, null, 2) }],
      };
    }

    if (name === 'delete_project') {
      const deleted = projectConfigs.delete(args.projectName);
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: deleted }) }],
      };
    }

    return {
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      isError: true,
    };
  });

  logger.info('Project config tools registered');
}
