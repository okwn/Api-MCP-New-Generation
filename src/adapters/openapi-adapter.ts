import { logger } from '../core/logger.js';
import { ApiEndpoint } from '../core/types.js';

export interface OpenAPISpec {
  openapi?: string;
  swagger?: string;
  info: {
    title: string;
    version: string;
    description?: string;
  };
  paths: Record<string, Record<string, {
    summary?: string;
    description?: string;
    operationId?: string;
    parameters?: Array<{
      name: string;
      in: string;
      required?: boolean;
      schema?: Record<string, unknown>;
    }>;
    requestBody?: {
      content?: Record<string, { schema?: Record<string, unknown> }>;
    };
    responses?: Record<string, { description?: string }>;
  }>>;
  components?: {
    schemas?: Record<string, Record<string, unknown>>;
    securitySchemes?: Record<string, Record<string, string>>;
  };
}

export class OpenAPIAdapter {
  parseSpec(spec: OpenAPISpec): ApiEndpoint[] {
    logger.debug('Parsing OpenAPI spec', { title: spec.info.title });
    const endpoints: ApiEndpoint[] = [];

    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, details] of Object.entries(methods)) {
        if (['get', 'post', 'put', 'patch', 'delete', 'options', 'head'].includes(method)) {
          endpoints.push({
            id: details.operationId || `${method}-${path}`,
            name: details.summary || details.operationId || `${method.toUpperCase()} ${path}`,
            url: `{{baseUrl}}${path}`,
            method: method.toUpperCase() as ApiEndpoint['method'],
            description: details.description || details.summary,
          });
        }
      }
    }

    logger.info('Parsed OpenAPI spec', { endpointCount: endpoints.length });
    return endpoints;
  }

  generateRequestBody(endpoint: ApiEndpoint, spec: OpenAPISpec): Record<string, unknown> | null {
    const pathParts = endpoint.url.split('/');
    const basePath = pathParts.slice(0, -1).join('/');
    const pathTemplate = pathParts[pathParts.length - 1];

    const pathDef = spec.paths?.[pathTemplate];
    if (!pathDef) return null;

    const methodDef = pathDef[endpoint.method.toLowerCase()];
    if (!methodDef?.requestBody?.content) return null;

    const jsonContent = methodDef.requestBody.content['application/json'];
    if (!jsonContent?.schema) return null;

    return this.generateFromSchema(jsonContent.schema);
  }

  private generateFromSchema(schema: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    if (schema.type === 'object' && schema.properties) {
      const props = schema.properties as Record<string, Record<string, unknown>>;
      for (const [key, propSchema] of Object.entries(props)) {
        result[key] = this.generateFromSchema(propSchema);
      }
    } else if (schema.type === 'string') {
      return schema.example || schema.default || '';
    } else if (schema.type === 'number' || schema.type === 'integer') {
      return schema.example || schema.default || 0;
    } else if (schema.type === 'boolean') {
      return schema.example || schema.default || false;
    } else if (schema.type === 'array') {
      return schema.example || [];
    }

    return result;
  }
}

export const openAPIAdapter = new OpenAPIAdapter();
