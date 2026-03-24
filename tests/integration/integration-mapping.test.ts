import { describe, it, expect, beforeEach } from 'vitest';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { registerIntegrationMappingTools } from '../../src/tools/integration-mapping.js';

describe('Integration Mapping Tools', () => {
  let server: Server;

  beforeEach(() => {
    server = new Server(
      { name: 'test-server', version: '1.0.0' },
      { capabilities: { tools: {} } }
    );
    registerIntegrationMappingTools(server);
  });

  it('should list all mapping tools', async () => {
    const response = await server.requestHandler(
      { method: 'tools/list', params: {} } as any,
      {} as any
    );

    const tools = (response as any).tools;
    const toolNames = tools.map((t: any) => t.name);

    expect(toolNames).toContain('create_integration_mapping');
    expect(toolNames).toContain('get_integration_mapping');
    expect(toolNames).toContain('list_mappings');
    expect(toolNames).toContain('apply_mapping');
    expect(toolNames).toContain('delete_mapping');
  });

  it('should create an integration mapping', async () => {
    const response = await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'create_integration_mapping',
          arguments: {
            name: 'user-sync',
            sourceService: 'api-a',
            targetService: 'api-b',
            mappings: [
              { sourcePath: 'user.id', targetPath: 'externalId' },
              { sourcePath: 'user.email', targetPath: 'contact.email' },
            ],
          },
        },
      } as any,
      {} as any
    );

    const result = JSON.parse((response as any).content[0].text);
    expect(result.success).toBe(true);
    expect(result.mapping.name).toBe('user-sync');
    expect(result.mapping.mappings).toHaveLength(2);
  });

  it('should apply a mapping to transform data', async () => {
    // First create the mapping
    await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'create_integration_mapping',
          arguments: {
            name: 'simple-sync',
            sourceService: 'src',
            targetService: 'tgt',
            mappings: [
              { sourcePath: 'id', targetPath: 'externalId' },
              { sourcePath: 'name', targetPath: 'displayName' },
            ],
          },
        },
      } as any,
      {} as any
    );

    // Then apply it
    const response = await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'apply_mapping',
          arguments: {
            mappingName: 'simple-sync',
            data: { id: '123', name: 'Test User' },
          },
        },
      } as any,
      {} as any
    );

    const result = JSON.parse((response as any).content[0].text);
    expect(result.result.externalId).toBe('123');
    expect(result.result.displayName).toBe('Test User');
  });

  it('should list all mappings', async () => {
    const response = await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'list_mappings',
          arguments: {},
        },
      } as any,
      {} as any
    );

    const result = JSON.parse((response as any).content[0].text);
    expect(result.mappings).toBeDefined();
    expect(Array.isArray(result.mappings)).toBe(true);
  });

  it('should return error for non-existent mapping', async () => {
    const response = await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'get_integration_mapping',
          arguments: { mappingName: 'non-existent' },
        },
      } as any,
      {} as any
    );

    expect((response as any).isError).toBe(true);
  });
});
