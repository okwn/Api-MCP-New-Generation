import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { TestRunner } from '../../src/core/test-runner.js';

describe('TestRunner', () => {
  let runner: TestRunner;
  let tempDir: string;

  beforeEach(() => {
    runner = new TestRunner();
    tempDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'test-runner-'));
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('generateTestFiles', () => {
    it('should create tests directory', () => {
      runner.generateTestFiles(tempDir);
      expect(fs.existsSync(path.join(tempDir, 'tests'))).toBe(true);
    });

    it('should create unit test files by default', () => {
      const files = runner.generateTestFiles(tempDir);
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/unit/sample.test.ts'))).toBe(true);
    });

    it('should create route test files by default', () => {
      const files = runner.generateTestFiles(tempDir);
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/unit/routes.test.ts'))).toBe(true);
    });

    it('should create smoke test files by default', () => {
      const files = runner.generateTestFiles(tempDir);
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/smoke/smoke.test.ts'))).toBe(true);
    });

    it('should create env validation test files by default', () => {
      const files = runner.generateTestFiles(tempDir);
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/env-validation/env-validation.test.ts'))).toBe(true);
    });

    it('should not create unit tests when includeUnit is false', () => {
      const files = runner.generateTestFiles(tempDir, { includeUnit: false });
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/unit/sample.test.ts'))).toBe(false);
    });

    it('should not create route tests when includeRoute is false', () => {
      const files = runner.generateTestFiles(tempDir, { includeRoute: false });
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/unit/routes.test.ts'))).toBe(false);
    });

    it('should not create smoke tests when includeSmoke is false', () => {
      const files = runner.generateTestFiles(tempDir, { includeSmoke: false });
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/smoke/smoke.test.ts'))).toBe(false);
    });

    it('should not create env validation tests when includeEnvValidation is false', () => {
      const files = runner.generateTestFiles(tempDir, { includeEnvValidation: false });
      const normalizedFiles = files.map(f => f.replace(/\\/g, '/'));
      expect(normalizedFiles.some(f => f.includes('tests/env-validation/env-validation.test.ts'))).toBe(false);
    });

    it('should return array of created file paths', () => {
      const files = runner.generateTestFiles(tempDir);
      expect(Array.isArray(files)).toBe(true);
      expect(files.length).toBeGreaterThan(0);
    });

    it('should create files with valid test content', () => {
      runner.generateTestFiles(tempDir);
      const routeTestPath = path.join(tempDir, 'tests/unit/routes.test.ts');
      expect(fs.existsSync(routeTestPath)).toBe(true);
      const content = fs.readFileSync(routeTestPath, 'utf-8');
      expect(content).toContain('describe');
      expect(content).toContain('it');
      expect(content).toContain('expect');
    });
  });

  describe('runTests', () => {
    it('should return result with exitCode and stdout', async () => {
      // Create minimal project structure
      fs.mkdirSync(path.join(tempDir, 'tests/unit'), { recursive: true });
      fs.writeFileSync(
        path.join(tempDir, 'tests/unit/sample.test.ts'),
        `import { describe, it, expect } from 'vitest';
        describe('sample', () => {
          it('should pass', () => {
            expect(1 + 1).toBe(2);
          });
        });`
      );

      const result = await runner.runTests({
        projectPath: tempDir,
        testType: 'unit',
        reporter: 'spec',
      });

      expect(result.data).toBeDefined();
      expect(result.data.exitCode).toBeDefined();
      expect(typeof result.data.exitCode).toBe('number');
    });

    it('should include passed and failed counts', async () => {
      fs.mkdirSync(path.join(tempDir, 'tests/unit'), { recursive: true });
      fs.writeFileSync(
        path.join(tempDir, 'tests/unit/sample.test.ts'),
        `import { describe, it, expect } from 'vitest';
        describe('sample', () => {
          it('should pass', () => {
            expect(1 + 1).toBe(2);
          });
        });`
      );

      const result = await runner.runTests({
        projectPath: tempDir,
        testType: 'unit',
        reporter: 'spec',
      });

      expect(result.data.passed).toBeDefined();
      expect(result.data.failed).toBeDefined();
    });
  });

  describe('createMockServer', () => {
    it('should return pid and port', async () => {
      const result = await runner.createMockServer({
        name: 'test-mock',
        port: 3999,
        routes: [
          {
            path: '/test',
            method: 'GET',
            response: { status: 200, body: { message: 'ok' } },
          },
        ],
      });

      expect(result.data.pid).toBeDefined();
      expect(result.data.port).toBe(3999);
      expect(result.data.baseUrl).toBe('http://localhost:3999');
      expect(result.data.routes).toContain('GET /test');

      // Cleanup
      runner.stopMockServer(result.data.pid);
    });

    it('should include routes in result', async () => {
      const result = await runner.createMockServer({
        name: 'test-mock',
        port: 3998,
        routes: [
          { path: '/api/users', method: 'GET', response: { status: 200, body: [] } },
          { path: '/api/users', method: 'POST', response: { status: 201, body: {} } },
        ],
      });

      expect(result.data.routes).toContain('GET /api/users');
      expect(result.data.routes).toContain('POST /api/users');

      // Cleanup
      runner.stopMockServer(result.data.pid);
    });
  });

  describe('stopMockServer', () => {
    it('should not throw when stopping valid pid', async () => {
      const result = await runner.createMockServer({
        name: 'test-mock',
        port: 3997,
        routes: [{ path: '/test', method: 'GET', response: { status: 200, body: {} } }],
      });

      expect(() => runner.stopMockServer(result.data.pid)).not.toThrow();
    });

    it('should handle stopping non-existent pid gracefully', () => {
      expect(() => runner.stopMockServer(999999)).not.toThrow();
    });
  });
});
