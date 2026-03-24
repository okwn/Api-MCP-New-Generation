import { describe, it, expect, beforeEach } from 'vitest';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { registerExternalServiceTools } from '../../src/tools/external-services.js';

describe('External Services Tools', () => {
  let server: Server;

  beforeEach(() => {
    server = new Server(
      { name: 'test-server', version: '1.0.0' },
      { capabilities: { tools: {} } }
    );
    registerExternalServiceTools(server);
  });

  it('should list all external service tools', async () => {
    const response = await server.requestHandler(
      { method: 'tools/list', params: {} } as any,
      {} as any
    );

    const tools = (response as any).tools;
    const toolNames = tools.map((t: any) => t.name);

    expect(toolNames).toContain('connect_external_service');
    expect(toolNames).toContain('test_connection');
    expect(toolNames).toContain('list_connections');
    expect(toolNames).toContain('disconnect_service');
  });

  it('should execute connect_external_service without URL', async () => {
    const response = await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'connect_external_service',
          arguments: {
            name: 'test-service',
            type: 'custom',
          },
        },
      } as any,
      {} as any
    );

    const result = JSON.parse((response as any).content[0].text);
    expect(result.success).toBe(true);
    expect(result.connection.name).toBe('test-service');
    expect(result.connection.status).toBe('disconnected');
  });

  it('should execute list_connections', async () => {
    const response = await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'list_connections',
          arguments: {},
        },
      } as any,
      {} as any
    );

    const result = JSON.parse((response as any).content[0].text);
    expect(result.connections).toBeDefined();
    expect(Array.isArray(result.connections)).toBe(true);
  });

  it('should execute disconnect_service', async () => {
    const response = await server.requestHandler(
      {
        method: 'tools/call',
        params: {
          name: 'disconnect_service',
          arguments: { serviceName: 'non-existent' },
        },
      } as any,
      {} as any
    );

    const result = JSON.parse((response as any).content[0].text);
    expect(result.success).toBe(false);
  });
});
