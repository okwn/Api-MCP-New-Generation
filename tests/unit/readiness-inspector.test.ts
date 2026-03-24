import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { ReadinessInspector } from '../../src/core/readiness-inspector.js';

describe('ReadinessInspector', () => {
  let inspector: ReadinessInspector;
  let tempDir: string;

  beforeEach(() => {
    inspector = new ReadinessInspector();
    tempDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'readiness-test-'));
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('inspect', () => {
    it('should return a result with report', async () => {
      const result = await inspector.inspect(tempDir);

      expect(result.data).toBeDefined();
      expect(result.data.report).toBeDefined();
    });

    it('should return readiness score between 0 and 100', async () => {
      const result = await inspector.inspect(tempDir);

      expect(result.data.report.score).toBeGreaterThanOrEqual(0);
      expect(result.data.report.score).toBeLessThanOrEqual(100);
    });

    it('should return status based on score', async () => {
      const result = await inspector.inspect(tempDir);

      expect(['ready', 'partial', 'not-ready']).toContain(result.data.report.status);
    });

    it('should include checks array', async () => {
      const result = await inspector.inspect(tempDir);

      expect(Array.isArray(result.data.report.checks)).toBe(true);
      expect(result.data.report.checks.length).toBeGreaterThan(0);
    });

    it('should include missing items', async () => {
      const result = await inspector.inspect(tempDir);

      expect(result.data.report.missing).toBeDefined();
      expect(result.data.report.missing.healthcheck).toBeDefined();
      expect(result.data.report.missing.envValidation).toBeDefined();
      expect(result.data.report.missing.errorHandler).toBeDefined();
    });

    it('should include recommendations', async () => {
      const result = await inspector.inspect(tempDir);

      expect(Array.isArray(result.data.report.recommendations)).toBe(true);
    });

    it('should mark missing tests in missing.tests array', async () => {
      const result = await inspector.inspect(tempDir);

      expect(Array.isArray(result.data.report.missing.tests)).toBe(true);
    });
  });

  describe('checkTestCoverage', () => {
    it('should detect missing unit tests directory', async () => {
      const result = await inspector.inspect(tempDir);

      const unitCheck = result.data.report.checks.find(c => c.name === 'Unit Tests');
      expect(unitCheck?.status).toBe('fail');
    });

    it('should detect existing unit tests directory', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/unit'), { recursive: true });
      fs.writeFileSync(
        path.join(tempDir, 'tests/unit/sample.test.ts'),
        'import { describe, it, expect } from "vitest"; describe("test", () => { it("works", () => expect(1).toBe(1)); });'
      );

      const result = await inspector.inspect(tempDir);

      const unitCheck = result.data.report.checks.find(c => c.name === 'Unit Tests');
      expect(unitCheck?.status).toBe('pass');
    });

    it('should detect missing route tests', async () => {
      const result = await inspector.inspect(tempDir);

      const routeCheck = result.data.report.checks.find(c => c.name === 'Route Tests');
      expect(routeCheck?.status).toBe('fail');
    });

    it('should detect existing route tests', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/unit'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'tests/unit/routes.test.ts'), '// test file');

      const result = await inspector.inspect(tempDir);

      const routeCheck = result.data.report.checks.find(c => c.name === 'Route Tests');
      expect(routeCheck?.status).toBe('pass');
    });
  });

  describe('checkHealthEndpoint', () => {
    it('should detect health endpoint in src/routes/health.ts', async () => {
      fs.mkdirSync(path.join(tempDir, 'src/routes'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/routes/health.ts'), 'export default {}');

      const result = await inspector.inspect(tempDir);

      const healthCheck = result.data.report.checks.find(c => c.name === 'Health Endpoint');
      expect(healthCheck?.status).toBe('pass');
    });

    it('should detect health endpoint in src/api/health.ts', async () => {
      fs.mkdirSync(path.join(tempDir, 'src/api'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/api/health.ts'), 'export default {}');

      const result = await inspector.inspect(tempDir);

      const healthCheck = result.data.report.checks.find(c => c.name === 'Health Endpoint');
      expect(healthCheck?.status).toBe('pass');
    });

    it('should not detect health endpoint when missing', async () => {
      const result = await inspector.inspect(tempDir);

      const healthCheck = result.data.report.checks.find(c => c.name === 'Health Endpoint');
      expect(healthCheck?.status).toBe('fail');
    });
  });

  describe('checkEnvValidation', () => {
    it('should detect env validation in src/config/env.ts with zod', async () => {
      fs.mkdirSync(path.join(tempDir, 'src/config'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/config/env.ts'), 'import { z } from "zod"; const schema = z.object({});');

      const result = await inspector.inspect(tempDir);

      const envCheck = result.data.report.checks.find(c => c.name === 'Env Validation');
      expect(envCheck?.status).toBe('pass');
    });

    it('should detect env validation with envSchema keyword', async () => {
      fs.mkdirSync(path.join(tempDir, 'src/config'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/config/env.ts'), 'const envSchema = {}');

      const result = await inspector.inspect(tempDir);

      const envCheck = result.data.report.checks.find(c => c.name === 'Env Validation');
      expect(envCheck?.status).toBe('pass');
    });

    it('should not detect env validation when missing', async () => {
      const result = await inspector.inspect(tempDir);

      const envCheck = result.data.report.checks.find(c => c.name === 'Env Validation');
      expect(envCheck?.status).toBe('fail');
    });
  });

  describe('checkErrorHandler', () => {
    it('should detect error handler middleware', async () => {
      fs.mkdirSync(path.join(tempDir, 'src/middleware'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/middleware/errorHandler.ts'), 'export default {}');

      const result = await inspector.inspect(tempDir);

      const errorCheck = result.data.report.checks.find(c => c.name === 'Error Handler');
      expect(errorCheck?.status).toBe('pass');
    });

    it('should return warning status when error handler is missing', async () => {
      const result = await inspector.inspect(tempDir);

      const errorCheck = result.data.report.checks.find(c => c.name === 'Error Handler');
      expect(errorCheck?.status).toBe('warning');
    });
  });

  describe('checkTimeoutHandling', () => {
    it('should detect timeout handling in main files', async () => {
      fs.mkdirSync(path.join(tempDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/index.ts'), 'const server = app.listen(3000); // timeout handling');

      const result = await inspector.inspect(tempDir);

      const timeoutCheck = result.data.report.checks.find(c => c.name === 'Timeout Handling');
      expect(timeoutCheck?.status).toBe('pass');
    });

    it('should detect timeout with AbortController', async () => {
      fs.mkdirSync(path.join(tempDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/server.ts'), 'const controller = new AbortController();');

      const result = await inspector.inspect(tempDir);

      const timeoutCheck = result.data.report.checks.find(c => c.name === 'Timeout Handling');
      expect(timeoutCheck?.status).toBe('pass');
    });

    it('should return warning when timeout handling is missing', async () => {
      const result = await inspector.inspect(tempDir);

      const timeoutCheck = result.data.report.checks.find(c => c.name === 'Timeout Handling');
      expect(timeoutCheck?.status).toBe('warning');
    });
  });

  describe('checkApiDocs', () => {
    it('should detect openapi.json', async () => {
      fs.writeFileSync(path.join(tempDir, 'openapi.json'), '{}');

      const result = await inspector.inspect(tempDir);

      const docsCheck = result.data.report.checks.find(c => c.name === 'API Documentation');
      expect(docsCheck?.status).toBe('pass');
    });

    it('should detect swagger.json', async () => {
      fs.writeFileSync(path.join(tempDir, 'swagger.json'), '{}');

      const result = await inspector.inspect(tempDir);

      const docsCheck = result.data.report.checks.find(c => c.name === 'API Documentation');
      expect(docsCheck?.status).toBe('pass');
    });

    it('should return warning when API docs are missing', async () => {
      const result = await inspector.inspect(tempDir);

      const docsCheck = result.data.report.checks.find(c => c.name === 'API Documentation');
      expect(docsCheck?.status).toBe('warning');
    });
  });

  describe('checkMockServer', () => {
    it('should detect mock server in tests/mocks/server.ts', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/mocks'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'tests/mocks/server.ts'), 'export default {}');

      const result = await inspector.inspect(tempDir);

      const mockCheck = result.data.report.checks.find(c => c.name === 'Mock Server');
      expect(mockCheck?.status).toBe('pass');
    });

    it('should return warning when mock server is missing', async () => {
      const result = await inspector.inspect(tempDir);

      const mockCheck = result.data.report.checks.find(c => c.name === 'Mock Server');
      expect(mockCheck?.status).toBe('warning');
    });
  });

  describe('checkContractTests', () => {
    it('should detect tests/contract directory', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/contract'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'tests/contract/api.test.ts'), '// contract test');

      const result = await inspector.inspect(tempDir);

      const contractCheck = result.data.report.checks.find(c => c.name === 'Contract Tests');
      expect(contractCheck?.status).toBe('pass');
    });

    it('should return warning when contract tests are empty', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/contract'), { recursive: true });

      const result = await inspector.inspect(tempDir);

      const contractCheck = result.data.report.checks.find(c => c.name === 'Contract Tests');
      expect(contractCheck?.status).toBe('warning');
    });
  });

  describe('checkWebhookSimulation', () => {
    it('should detect tests/webhook directory', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/webhook'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'tests/webhook/webhook.test.ts'), '// webhook test');

      const result = await inspector.inspect(tempDir);

      const webhookCheck = result.data.report.checks.find(c => c.name === 'Webhook Simulation');
      expect(webhookCheck?.status).toBe('pass');
    });

    it('should return warning when webhook tests are empty', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/webhook'), { recursive: true });

      const result = await inspector.inspect(tempDir);

      const webhookCheck = result.data.report.checks.find(c => c.name === 'Webhook Simulation');
      expect(webhookCheck?.status).toBe('warning');
    });
  });

  describe('generateRecommendations', () => {
    it('should recommend health endpoint when missing', async () => {
      const result = await inspector.inspect(tempDir);

      const hasHealthRecommendation = result.data.report.recommendations.some(
        r => r.toLowerCase().includes('health')
      );
      expect(hasHealthRecommendation).toBe(true);
    });

    it('should recommend tests when missing', async () => {
      const result = await inspector.inspect(tempDir);

      const hasTestRecommendation = result.data.report.recommendations.some(
        r => r.toLowerCase().includes('test')
      );
      expect(hasTestRecommendation).toBe(true);
    });
  });

  describe('score calculation', () => {
    it('should calculate score based on passed checks', async () => {
      // Create a project with all essential items
      fs.mkdirSync(path.join(tempDir, 'tests/unit'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'tests/unit/routes.test.ts'), '// route tests');
      fs.mkdirSync(path.join(tempDir, 'src/routes'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/routes/health.ts'), 'export default {}');
      fs.mkdirSync(path.join(tempDir, 'src/config'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src/config/env.ts'), 'import { z } from "zod";');

      const result = await inspector.inspect(tempDir);

      expect(result.data.report.score).toBeGreaterThan(0);
    });

    it('should return not-ready status for score below 50', async () => {
      // Empty project should have low score
      const result = await inspector.inspect(tempDir);

      if (result.data.report.score < 50) {
        expect(result.data.report.status).toBe('not-ready');
      }
    });
  });
});
