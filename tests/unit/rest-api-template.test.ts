import { describe, it, expect } from 'vitest';
import { restApiTemplate } from '../../src/templates/rest-api-template.js';

describe('restApiTemplate', () => {
  describe('generate', () => {
    it('should generate a complete REST API config', () => {
      const config = restApiTemplate.generate({ name: 'Test API' });

      expect(config.name).toBe('Test API');
      expect(config.baseUrl).toBe('http://localhost:3000/api');
      expect(config.apiPrefix).toBe('/api');
      expect(config.endpoints).toHaveLength(5);
    });

    it('should use custom baseUrl when provided', () => {
      const config = restApiTemplate.generate({
        name: 'Custom API',
        baseUrl: 'https://api.example.com/v2',
      });

      expect(config.baseUrl).toBe('https://api.example.com/v2');
    });

    it('should use custom apiPrefix when provided', () => {
      const config = restApiTemplate.generate({
        name: 'Custom API',
        apiPrefix: '/v1',
      });

      expect(config.apiPrefix).toBe('/v1');
    });

    it('should include list, get, create, update, delete endpoints', () => {
      const config = restApiTemplate.generate({ name: 'Test API' });
      const endpointIds = config.endpoints?.map((e) => e.id) || [];

      expect(endpointIds).toContain('list');
      expect(endpointIds).toContain('get');
      expect(endpointIds).toContain('create');
      expect(endpointIds).toContain('update');
      expect(endpointIds).toContain('delete');
    });

    it('should set correct HTTP methods for each endpoint', () => {
      const config = restApiTemplate.generate({ name: 'Test API' });
      const endpoints = config.endpoints || [];

      const listEndpoint = endpoints.find((e) => e.id === 'list');
      const createEndpoint = endpoints.find((e) => e.id === 'create');
      const deleteEndpoint = endpoints.find((e) => e.id === 'delete');

      expect(listEndpoint?.method).toBe('GET');
      expect(createEndpoint?.method).toBe('POST');
      expect(deleteEndpoint?.method).toBe('DELETE');
    });

    it('should use no auth when not specified', () => {
      const config = restApiTemplate.generate({ name: 'Test API' });
      expect(config.auth?.type).toBe('none');
    });

    it('should preserve custom auth when provided', () => {
      const config = restApiTemplate.generate({
        name: 'Test API',
        auth: { type: 'bearer', token: 'secret' },
      });

      expect(config.auth?.type).toBe('bearer');
      expect(config.auth?.token).toBe('secret');
    });

    it('should include descriptions for all endpoints', () => {
      const config = restApiTemplate.generate({ name: 'Test API' });

      for (const endpoint of config.endpoints || []) {
        expect(endpoint.description).toBeTruthy();
      }
    });
  });
});
