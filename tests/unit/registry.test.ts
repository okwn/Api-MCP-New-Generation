import { describe, it, expect, beforeEach } from 'vitest';
import { RegistryManager } from '../../src/core/registry.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';

describe('RegistryManager', () => {
  let manager: RegistryManager;
  let server: Server;

  beforeEach(() => {
    manager = new RegistryManager();
    server = new Server(
      { name: 'test', version: '1.0.0' },
      { capabilities: { tools: {}, prompts: {}, resources: {} } }
    );
  });

  describe('registerToolRegistrar', () => {
    it('should accept a tool registrar', () => {
      expect(() => {
        manager.registerToolRegistrar({
          register: () => {},
          getContract: () => [],
        });
      }).not.toThrow();
    });
  });

  describe('registerPromptRegistrar', () => {
    it('should accept a prompt registrar', () => {
      expect(() => {
        manager.registerPromptRegistrar({
          register: () => {},
          getContract: () => [],
        });
      }).not.toThrow();
    });
  });

  describe('registerResourceRegistrar', () => {
    it('should accept a resource registrar', () => {
      expect(() => {
        manager.registerResourceRegistrar({
          register: () => {},
          getContract: () => [],
        });
      }).not.toThrow();
    });
  });

  describe('registerAll', () => {
    it('should register all tools from registrars', () => {
      manager.registerToolRegistrar({
        register: () => {},
        getContract: () => [
          { name: 'tool1', description: 'Tool 1', inputSchema: {} },
          { name: 'tool2', description: 'Tool 2', inputSchema: {} },
        ],
      });

      manager.registerAll(server);

      const contracts = manager.getToolContracts();
      expect(contracts).toHaveLength(2);
      expect(contracts.map(t => t.name)).toContain('tool1');
      expect(contracts.map(t => t.name)).toContain('tool2');
    });

    it('should register all prompts from registrars', () => {
      manager.registerPromptRegistrar({
        register: () => {},
        getContract: () => [
          { name: 'prompt1', description: 'Prompt 1', arguments: [] },
        ],
      });

      manager.registerAll(server);

      const contracts = manager.getPromptContracts();
      expect(contracts).toHaveLength(1);
      expect(contracts[0].name).toBe('prompt1');
    });

    it('should register all resources from registrars', () => {
      manager.registerResourceRegistrar({
        register: () => {},
        getContract: () => [
          { uri: 'api://resource1', name: 'Resource 1', description: 'Desc 1' },
        ],
      });

      manager.registerAll(server);

      const contracts = manager.getResourceContracts();
      expect(contracts).toHaveLength(1);
      expect(contracts[0].uri).toBe('api://resource1');
    });

    it('should register resource templates when available', () => {
      manager.registerResourceRegistrar({
        register: () => {},
        getContract: () => [],
        registerTemplates: () => {},
        getTemplateContract: () => [
          { uriTemplate: 'api://template/{id}', name: 'Template', description: 'Desc' },
        ],
      });

      manager.registerAll(server);

      const templates = manager.getResourceTemplateContracts();
      expect(templates).toHaveLength(1);
      expect(templates[0].uriTemplate).toBe('api://template/{id}');
    });
  });

  describe('getDiagnostics', () => {
    it('should return all registered contracts', () => {
      manager.registerToolRegistrar({
        register: () => {},
        getContract: () => [{ name: 'tool1', description: 'Tool 1', inputSchema: {} }],
      });

      manager.registerPromptRegistrar({
        register: () => {},
        getContract: () => [{ name: 'prompt1', description: 'Prompt 1', arguments: [] }],
      });

      manager.registerResourceRegistrar({
        register: () => {},
        getContract: () => [{ uri: 'api://res1', name: 'Res 1', description: 'Desc' }],
      });

      const diagnostics = manager.getDiagnostics();

      expect(diagnostics.tools).toHaveLength(1);
      expect(diagnostics.prompts).toHaveLength(1);
      expect(diagnostics.resources).toHaveLength(1);
    });
  });

  describe('getToolContracts', () => {
    it('should return empty array when no tools registered', () => {
      const contracts = manager.getToolContracts();
      expect(contracts).toEqual([]);
    });
  });

  describe('getPromptContracts', () => {
    it('should return empty array when no prompts registered', () => {
      const contracts = manager.getPromptContracts();
      expect(contracts).toEqual([]);
    });
  });

  describe('getResourceContracts', () => {
    it('should return empty array when no resources registered', () => {
      const contracts = manager.getResourceContracts();
      expect(contracts).toEqual([]);
    });
  });
});
