import { describe, it, expect } from 'vitest';
import { OpenAPIAdapter, OpenAPISpec } from '../../src/adapters/openapi-adapter.js';

describe('OpenAPIAdapter', () => {
  const adapter = new OpenAPIAdapter();

  describe('parseSpec', () => {
    it('should parse a basic OpenAPI spec', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        paths: {
          '/users': {
            get: {
              summary: 'List users',
              operationId: 'listUsers',
            },
            post: {
              summary: 'Create user',
              operationId: 'createUser',
            },
          },
        },
      };

      const endpoints = adapter.parseSpec(spec);
      expect(endpoints).toHaveLength(2);
      expect(endpoints[0].method).toBe('GET');
      expect(endpoints[1].method).toBe('POST');
    });

    it('should use operationId as id when available', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        paths: {
          '/users': {
            get: {
              operationId: 'listUsers',
            },
          },
        },
      };

      const endpoints = adapter.parseSpec(spec);
      expect(endpoints[0].id).toBe('listUsers');
    });

    it('should handle all HTTP methods', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        paths: {
          '/test': {
            get: { summary: 'Get' },
            post: { summary: 'Post' },
            put: { summary: 'Put' },
            patch: { summary: 'Patch' },
            delete: { summary: 'Delete' },
          },
        },
      };

      const endpoints = adapter.parseSpec(spec);
      expect(endpoints).toHaveLength(5);
    });

    it('should ignore non-HTTP methods', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        paths: {
          '/test': {
            get: { summary: 'Get' },
            parameters: [],
          },
        },
      };

      const endpoints = adapter.parseSpec(spec);
      expect(endpoints).toHaveLength(1);
    });
  });

  describe('generateRequestBody', () => {
    it('should return null for endpoint not in spec', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        paths: {},
      };

      const result = adapter.generateRequestBody(
        { id: 'test', name: 'Test', url: '/test', method: 'POST' },
        spec
      );
      expect(result).toBeNull();
    });

    it('should return null for endpoint without requestBody', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        paths: {
          '/test': {
            post: { summary: 'Post' },
          },
        },
      };

      const result = adapter.generateRequestBody(
        { id: 'test', name: 'Test', url: '/test', method: 'POST' },
        spec
      );
      expect(result).toBeNull();
    });
  });
});
