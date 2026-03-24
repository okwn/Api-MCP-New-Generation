import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { IntegrationMappingSchema } from '../core/types.js';
import { logger } from '../core/logger.js';

const mappings = new Map<string, z.infer<typeof IntegrationMappingSchema>>();

export function registerIntegrationMappingTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'create_integration_mapping',
          description: 'Create a mapping between source and target API fields for data transformation',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Name of the integration mapping' },
              sourceService: { type: 'string', description: 'Source service identifier' },
              targetService: { type: 'string', description: 'Target service identifier' },
              mappings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sourcePath: { type: 'string', description: 'JSON path in source (e.g., data.user.id)' },
                    targetPath: { type: 'string', description: 'JSON path in target (e.g., user.externalId)' },
                    transform: { type: 'string', description: 'Optional transformation function name' },
                  },
                },
              },
            },
            required: ['name', 'sourceService', 'targetService', 'mappings'],
          },
        },
        {
          name: 'get_integration_mapping',
          description: 'Retrieve an integration mapping by name',
          inputSchema: {
            type: 'object',
            properties: {
              mappingName: { type: 'string' },
            },
            required: ['mappingName'],
          },
        },
        {
          name: 'list_mappings',
          description: 'List all integration mappings',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'apply_mapping',
          description: 'Apply an integration mapping to transform data from source to target format',
          inputSchema: {
            type: 'object',
            properties: {
              mappingName: { type: 'string' },
              data: { type: 'object', description: 'Source data to transform' },
            },
            required: ['mappingName', 'data'],
          },
        },
        {
          name: 'delete_mapping',
          description: 'Delete an integration mapping',
          inputSchema: {
            type: 'object',
            properties: {
              mappingName: { type: 'string' },
            },
            required: ['mappingName'],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === 'create_integration_mapping') {
      try {
        const mapping = IntegrationMappingSchema.parse({
          id: crypto.randomUUID(),
          name: args.name,
          sourceService: args.sourceService,
          targetService: args.targetService,
          mappings: args.mappings,
        });

        mappings.set(args.name, mapping);
        logger.info('Integration mapping created', { name: args.name });

        return {
          content: [{ type: 'text', text: JSON.stringify({ success: true, mapping }, null, 2) }],
        };
      } catch (error) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: (error as Error).message }) }],
          isError: true,
        };
      }
    }

    if (name === 'get_integration_mapping') {
      const mapping = mappings.get(args.mappingName);
      if (!mapping) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'Mapping not found' }) }],
          isError: true,
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(mapping, null, 2) }],
      };
    }

    if (name === 'list_mappings') {
      return {
        content: [{ type: 'text', text: JSON.stringify({ mappings: Array.from(mappings.values()) }, null, 2) }],
      };
    }

    if (name === 'apply_mapping') {
      const mapping = mappings.get(args.mappingName);
      if (!mapping) {
        return {
          content: [{ type: 'text', text: JSON.stringify({ error: 'Mapping not found' }) }],
          isError: true,
        };
      }

      const sourceData = args.data;
      const transformed: Record<string, unknown> = {};

      for (const map of mapping.mappings) {
        const value = getValueByPath(sourceData, map.sourcePath);
        setValueByPath(transformed, map.targetPath, value);
      }

      logger.debug('Mapping applied', { mappingName: args.mappingName });

      return {
        content: [{ type: 'text', text: JSON.stringify({ result: transformed }, null, 2) }],
      };
    }

    if (name === 'delete_mapping') {
      const deleted = mappings.delete(args.mappingName);
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: deleted }) }],
      };
    }

    return {
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      isError: true,
    };
  });
}

function getValueByPath(obj: unknown, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }

  return current;
}

function setValueByPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  const last = parts.pop();

  if (!last) return;

  let current = obj;
  for (const part of parts) {
    if (!(part in current)) {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }

  current[last] = value;
}
