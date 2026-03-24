import { describe, it, expect, beforeEach } from 'vitest';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { registerApiTestingTools } from '../../src/tools/api-testing.js';
import { registerProjectIntegrationTools } from '../../src/tools/project-integration.js';

describe('Tool Handlers Integration', () => {
  let server: Server;

  beforeEach(() => {
    server = new Server(
      { name: 'test-server', version: '1.0.0' },
      { capabilities: { tools: {} } }
    );
  });

  describe('API Testing Tools', () => {
    beforeEach(() => {
      registerApiTestingTools(server);
    });

    it('should list all API testing tools', async () => {
      const response = await server.requestHandler(
        { method: 'tools/list', params: {} } as any,
        {} as any
      );

      const tools = (response as any).tools;
      const toolNames = tools.map((t: any) => t.name);

      expect(toolNames).toContain('test_endpoint');
      expect(toolNames).toContain('test_batch_endpoints');
    });

    it('should return tool descriptions', async () => {
      const response = await server.requestHandler(
        { method: 'tools/list', params: {} } as any,
        {} as any
      );

      const tools = (response as any).tools;
      const testEndpoint = tools.find((t: any) => t.name === 'test_endpoint');

      expect(testEndpoint.description).toContain('Test an API endpoint');
      expect(testEndpoint.inputSchema.properties).toBeDefined();
    });
  });

  describe('Project Integration Tools', () => {
    beforeEach(() => {
      registerProjectIntegrationTools(server);
    });

    it('should list all project integration tools', async () => {
      const response = await server.requestHandler(
        { method: 'tools/list', params: {} } as any,
        {} as any
      );

      const tools = (response as any).tools;
      const toolNames = tools.map((t: any) => t.name);

      expect(toolNames).toContain('create_project_config');
      expect(toolNames).toContain('get_project_config');
      expect(toolNames).toContain('list_projects');
      expect(toolNames).toContain('generate_template_project');
      expect(toolNames).toContain('delete_project');
    });

    it('should execute generate_template_project', async () => {
      const response = await server.requestHandler(
        {
          method: 'tools/call',
          params: {
            name: 'generate_template_project',
            arguments: { name: 'test-project', template: 'rest-api' },
          },
        } as any,
        {} as any
      );

      const result = JSON.parse((response as any).content[0].text);
      expect(result.success).toBe(true);
      expect(result.project.name).toBe('test-project');
    });

    it('should execute list_projects', async () => {
      const response = await server.requestHandler(
        {
          method: 'tools/call',
          params: {
            name: 'list_projects',
            arguments: {},
          },
        } as any,
        {} as any
      );

      const result = JSON.parse((response as any).content[0].text);
      expect(result.projects).toBeDefined();
      expect(Array.isArray(result.projects)).toBe(true);
    });

    it('should return error for unknown tool', async () => {
      const response = await server.requestHandler(
        {
          method: 'tools/call',
          params: {
            name: 'unknown_tool',
            arguments: {},
          },
        } as any,
        {} as any
      );

      expect((response as any).isError).toBe(true);
    });
  });
});
