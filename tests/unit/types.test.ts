import { describe, it, expect } from 'vitest';
import {
  ApiEndpointSchema,
  ApiRequestSchema,
  ApiResponseSchema,
  ProjectConfigSchema,
  IntegrationMappingSchema,
} from '../../src/core/types.js';

describe('Core Types', () => {
  describe('ApiEndpointSchema', () => {
    it('should validate a valid endpoint', () => {
      const endpoint = {
        id: 'test-endpoint',
        name: 'Test Endpoint',
        url: 'https://api.example.com/test',
        method: 'GET' as const,
      };

      const result = ApiEndpointSchema.safeParse(endpoint);
      expect(result.success).toBe(true);
    });

    it('should reject invalid URL', () => {
      const endpoint = {
        id: 'test-endpoint',
        name: 'Test Endpoint',
        url: 'not-a-url',
        method: 'GET' as const,
      };

      const result = ApiEndpointSchema.safeParse(endpoint);
      expect(result.success).toBe(false);
    });

    it('should reject invalid HTTP method', () => {
      const endpoint = {
        id: 'test-endpoint',
        name: 'Test Endpoint',
        url: 'https://api.example.com/test',
        method: 'INVALID' as any,
      };

      const result = ApiEndpointSchema.safeParse(endpoint);
      expect(result.success).toBe(false);
    });

    it('should accept optional fields', () => {
      const endpoint = {
        id: 'test-endpoint',
        name: 'Test Endpoint',
        url: 'https://api.example.com/test',
        method: 'POST' as const,
        headers: { 'Content-Type': 'application/json' },
        description: 'A test endpoint',
      };

      const result = ApiEndpointSchema.safeParse(endpoint);
      expect(result.success).toBe(true);
    });
  });

  describe('ApiRequestSchema', () => {
    it('should validate a valid request', () => {
      const request = {
        endpoint: 'https://api.example.com/test',
        method: 'POST' as const,
        body: { name: 'Test' },
      };

      const result = ApiRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    it('should accept empty optional fields', () => {
      const request = {
        endpoint: 'https://api.example.com/test',
      };

      const result = ApiRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });
  });

  describe('ApiResponseSchema', () => {
    it('should validate a valid response', () => {
      const response = {
        status: 200,
        statusText: 'OK',
        data: { success: true },
        headers: { 'content-type': 'application/json' },
        duration: 150,
      };

      const result = ApiResponseSchema.safeParse(response);
      expect(result.success).toBe(true);
    });

    it('should reject negative duration', () => {
      const response = {
        status: 200,
        statusText: 'OK',
        data: {},
        headers: {},
        duration: -1,
      };

      const result = ApiResponseSchema.safeParse(response);
      expect(result.success).toBe(false);
    });
  });

  describe('ProjectConfigSchema', () => {
    it('should validate a minimal config', () => {
      const config = {
        name: 'test-project',
      };

      const result = ProjectConfigSchema.safeParse(config);
      expect(result.success).toBe(true);
    });

    it('should validate full auth config', () => {
      const config = {
        name: 'test-project',
        auth: {
          type: 'bearer' as const,
          token: 'secret-token',
        },
      };

      const result = ProjectConfigSchema.safeParse(config);
      expect(result.success).toBe(true);
    });

    it('should reject invalid auth type', () => {
      const config = {
        name: 'test-project',
        auth: {
          type: 'invalid' as any,
        },
      };

      const result = ProjectConfigSchema.safeParse(config);
      expect(result.success).toBe(false);
    });
  });

  describe('IntegrationMappingSchema', () => {
    it('should validate a valid mapping', () => {
      const mapping = {
        id: 'mapping-1',
        name: 'user-sync',
        sourceService: 'api-a',
        targetService: 'api-b',
        mappings: [
          { sourcePath: 'user.id', targetPath: 'externalId' },
        ],
      };

      const result = IntegrationMappingSchema.safeParse(mapping);
      expect(result.success).toBe(true);
    });

    it('should accept mappings with transforms', () => {
      const mapping = {
        id: 'mapping-1',
        name: 'user-sync',
        sourceService: 'api-a',
        targetService: 'api-b',
        mappings: [
          { sourcePath: 'user.id', targetPath: 'externalId', transform: 'toString' },
        ],
      };

      const result = IntegrationMappingSchema.safeParse(mapping);
      expect(result.success).toBe(true);
    });

    it('should reject empty mappings array', () => {
      const mapping = {
        id: 'mapping-1',
        name: 'user-sync',
        sourceService: 'api-a',
        targetService: 'api-b',
        mappings: [],
      };

      const result = IntegrationMappingSchema.safeParse(mapping);
      expect(result.success).toBe(false);
    });
  });
});
