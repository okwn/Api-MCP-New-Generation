import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HealthValidator } from '../../src/core/validation.js';

describe('HealthValidator', () => {
  let validator: HealthValidator;

  beforeEach(() => {
    validator = new HealthValidator();
  });

  describe('validate', () => {
    it('should return a validation result', async () => {
      const result = await validator.validate();

      expect(result).toBeDefined();
      expect(result.status).toMatch(/healthy|degraded|unhealthy/);
      expect(result.timestamp).toBeDefined();
      expect(result.version).toBeDefined();
      expect(result.nodeVersion).toBeDefined();
      expect(result.platform).toBeDefined();
      expect(result.arch).toBeDefined();
      expect(result.checks).toBeDefined();
      expect(result.uptime).toBeGreaterThanOrEqual(0);
    });

    it('should include all required check categories', async () => {
      const result = await validator.validate();

      expect(result.checks.requiredEnvVars).toBeDefined();
      expect(result.checks.tempWorkspace).toBeDefined();
      expect(result.checks.nodeCompatibility).toBeDefined();
      expect(result.checks.adapterRegistration).toBeDefined();
    });

    it('should check node version compatibility', async () => {
      const result = await validator.validate();
      const nodeCheck = result.checks.nodeCompatibility[0];

      expect(nodeCheck.name).toBe('node-compatibility');
      expect(nodeCheck.severity).toBeDefined();
      expect(nodeCheck.message).toContain('Node.js');
    });

    it('should check temp workspace', async () => {
      const result = await validator.validate();
      const tempCheck = result.checks.tempWorkspace[0];

      expect(tempCheck.name).toBe('temp-workspace');
      expect(tempCheck.passed).toBe(true); // Should pass in normal circumstances
    });

    it('should return proper status based on checks', async () => {
      const result = await validator.validate();

      // If critical checks failed, status should be unhealthy
      const criticalFailed = Object.values(result.checks).some(
        checks => checks.some(c => !c.passed && c.severity === 'critical')
      );

      if (criticalFailed) {
        expect(result.status).toBe('unhealthy');
      }
    });
  });

  describe('getDiagnostics', () => {
    it('should return diagnostics with proper structure', async () => {
      const mockRegistry = {
        getToolContracts: () => [
          { name: 'test_tool', description: 'A test tool', inputSchema: {} }
        ],
        getPromptContracts: () => [
          { name: 'test_prompt', description: 'A test prompt', arguments: [] }
        ],
        getResourceContracts: () => [
          { uri: 'api://test', name: 'Test', description: 'A test resource' }
        ],
        getResourceTemplateContracts: () => [
          { uriTemplate: 'api://test/{id}', name: 'Test Template', description: 'A test template' }
        ],
      };

      const result = await validator.getDiagnostics(mockRegistry);

      expect(result.status).toMatch(/ok|warning|error/);
      expect(result.timestamp).toBeDefined();
      expect(result.loadedTools).toHaveLength(1);
      expect(result.loadedPrompts).toHaveLength(1);
      expect(result.loadedResources).toHaveLength(1);
      expect(result.loadedResourceTemplates).toHaveLength(1);
      expect(result.serverMetrics).toBeDefined();
      expect(result.serverMetrics.uptime).toBeGreaterThanOrEqual(0);
    });

    it('should detect missing optional integrations', async () => {
      const mockRegistry = {
        getToolContracts: () => [],
        getPromptContracts: () => [],
        getResourceContracts: () => [],
        getResourceTemplateContracts: () => [],
      };

      const result = await validator.getDiagnostics(mockRegistry);

      // Should detect missing external service configurations
      expect(result.missingOptionalIntegrations).toBeDefined();
    });
  });
});
