import { z } from 'zod';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { httpAdapter } from '../adapters/http-adapter.js';
import { ApiRequestSchema, ApiResponseSchema } from '../core/types.js';
import { logger } from '../core/logger.js';

const TestEndpointArgsSchema = z.object({
  url: z.string().url(),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
  params: z.record(z.unknown()).optional(),
  body: z.unknown().optional(),
  headers: z.record(z.string()).optional(),
  timeout: z.number().optional(),
});

export function registerApiTestingTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'test_endpoint',
          description: 'Test an API endpoint by making an HTTP request. Returns status, response data, headers, and duration.',
          inputSchema: {
            type: 'object',
            properties: {
              url: { type: 'string', description: 'The URL to test' },
              method: {
                type: 'string',
                enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
                default: 'GET',
                description: 'HTTP method',
              },
              params: {
                type: 'object',
                description: 'Query parameters',
              },
              body: {
                type: 'object',
                description: 'Request body (for POST, PUT, PATCH)',
              },
              headers: {
                type: 'object',
                description: 'Additional headers',
              },
              timeout: {
                type: 'number',
                description: 'Request timeout in milliseconds',
              },
            },
            required: ['url'],
          },
        },
        {
          name: 'test_batch_endpoints',
          description: 'Test multiple API endpoints in sequence. Useful for testing API functionality end-to-end.',
          inputSchema: {
            type: 'object',
            properties: {
              endpoints: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    url: { type: 'string' },
                    method: { type: 'string' },
                    params: { type: 'object' },
                    body: { type: 'object' },
                    headers: { type: 'object' },
                  },
                },
              },
            },
            required: ['endpoints'],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === 'test_endpoint') {
      try {
        const parsed = TestEndpointArgsSchema.parse(args);
        const request: z.infer<typeof ApiRequestSchema> = {
          endpoint: parsed.url,
          method: parsed.method,
          params: parsed.params,
          body: parsed.body,
          headers: parsed.headers,
          timeout: parsed.timeout,
        };

        logger.info('Testing endpoint', { url: parsed.url, method: parsed.method });
        const response = await httpAdapter.request(request);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                ApiResponseSchema.parse(response),
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('Endpoint test failed', { error });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ error: (error as Error).message }),
            },
          ],
          isError: true,
        };
      }
    }

    if (name === 'test_batch_endpoints') {
      const endpoints = args.endpoints as Array<{
        url: string;
        method?: string;
        params?: Record<string, unknown>;
        body?: unknown;
        headers?: Record<string, string>;
      }>;

      const results = [];
      for (const endpoint of endpoints) {
        const request: z.infer<typeof ApiRequestSchema> = {
          endpoint: endpoint.url,
          method: (endpoint.method as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE') || 'GET',
          params: endpoint.params,
          body: endpoint.body,
          headers: endpoint.headers,
        };

        const response = await httpAdapter.request(request);
        results.push(ApiResponseSchema.parse(response));
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(results, null, 2),
          },
        ],
      };
    }

    return {
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      isError: true,
    };
  });
}
