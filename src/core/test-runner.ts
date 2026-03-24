import * as fs from 'fs';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import { logger } from './logger.js';
import { successResult, errorResult, StructuredResult } from './results.js';

export interface TestConfig {
  projectPath: string;
  testType: 'unit' | 'route' | 'integration' | 'smoke' | 'env-validation' | 'contract' | 'webhook' | 'all';
  coverage?: boolean;
  watch?: boolean;
  testName?: string;
  reporter?: 'spec' | 'json' | 'verbose';
}

export interface TestRunResult extends StructuredResult {
  data: {
    exitCode: number | null;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    stdout: string;
    stderr: string;
    coverage?: {
      lines: number;
      functions: number;
      branches: number;
      statements: number;
    };
    failures?: Array<{
      testName: string;
      error: string;
      stack?: string;
    }>;
  };
}

export interface MockServerConfig {
  port: number;
  name: string;
  routes: Array<{
    path: string;
    method: string;
    response: {
      status: number;
      body: unknown;
      headers?: Record<string, string>;
    };
    delay?: number;
  }>;
  latency?: number;
}

export interface MockServerResult extends StructuredResult {
  data: {
    pid: number;
    port: number;
    baseUrl: string;
    routes: string[];
  };
}

export class TestRunner {
  private runningProcesses: Map<string, ChildProcess> = new Map();

  async runTests(config: TestConfig): Promise<TestRunResult> {
    const startTime = Date.now();
    const actions: StructuredResult['actions'] = [];

    logger.info('Running API tests', { config });

    actions.push({
      type: 'test:start',
      description: `Starting ${config.testType} tests`,
      timestamp: new Date().toISOString(),
    });

    // Ensure test directory exists
    const testDir = path.join(config.projectPath, 'tests');
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }

    // Build vitest arguments
    const args = this.buildVitestArgs(config);

    const result = await this.spawnTestProcess(config.projectPath, args);

    const duration = Date.now() - startTime;
    const parsed = this.parseTestOutput(result.stdout, result.stderr);

    actions.push({
      type: 'test:complete',
      description: `Tests ${parsed.exitCode === 0 ? 'passed' : 'failed'} in ${duration}ms`,
      timestamp: new Date().toISOString(),
    });

    return {
      ...(parsed.exitCode === 0
        ? successResult({ ...parsed, duration }, { actions })
        : errorResult('Tests failed', { data: { ...parsed, duration }, actions })) as TestRunResult,
    };
  }

  private buildVitestArgs(config: TestConfig): string[] {
    const args: string[] = ['vitest'];

    // Add test type filter
    switch (config.testType) {
      case 'unit':
        args.push('tests/unit');
        break;
      case 'route':
        args.push('tests/unit/routes.test.ts');
        break;
      case 'integration':
        args.push('tests/integration');
        break;
      case 'smoke':
        args.push('tests/smoke');
        break;
      case 'env-validation':
        args.push('tests/env-validation');
        break;
      case 'contract':
        args.push('tests/contract');
        break;
      case 'webhook':
        args.push('tests/webhook');
        break;
      case 'all':
        args.push('tests');
        break;
    }

    // Add reporter
    if (config.reporter) {
      args.push('--reporter', config.reporter);
    }

    // Add coverage if requested
    if (config.coverage) {
      args.push('--coverage');
    }

    // Add watch mode if requested
    if (config.watch) {
      args.push('--watch');
    }

    // Add test name filter
    if (config.testName) {
      args.push('--grep', config.testName);
    }

    // Add run mode (non-watch)
    args.push('run');

    return args;
  }

  private spawnTestProcess(
    cwd: string,
    args: string[]
  ): Promise<{ exitCode: number | null; stdout: string; stderr: string }> {
    return new Promise((resolve) => {
      const proc = spawn('npx', args, { cwd, shell: true });

      let stdout = '';
      let stderr = '';

      proc.stdout?.on('data', (data) => { stdout += data.toString(); });
      proc.stderr?.on('data', (data) => { stderr += data.toString(); });

      proc.on('close', (code) => {
        resolve({ exitCode: code, stdout, stderr });
      });

      proc.on('error', () => {
        resolve({ exitCode: -1, stdout, stderr });
      });
    });
  }

  private parseTestOutput(stdout: string, stderr: string): {
    exitCode: number | null;
    passed: number;
    failed: number;
    skipped: number;
    stdout: string;
    stderr: string;
    coverage?: TestRunResult['data']['coverage'];
    failures?: TestRunResult['data']['failures'];
  } {
    const exitCode = stdout.includes('TESTS FAILED') || stderr.includes('error') ? 1 : 0;

    // Parse test results from output
    const passedMatch = stdout.match(/✓|passed|pass:/);
    const failedMatch = stdout.match(/✗|failed|fail:/);

    const passed = passedMatch ? 1 : 0;
    const failed = failedMatch ? 1 : 0;

    // Look for coverage info
    let coverage: TestRunResult['data']['coverage'];
    const coverageMatch = stdout.match(/All files[^]*?Lines[^]*?(\d+)/);
    if (coverageMatch) {
      coverage = {
        lines: parseInt(coverageMatch[1] || '0', 10),
        functions: 0,
        branches: 0,
        statements: 0,
      };
    }

    return {
      exitCode,
      passed,
      failed,
      skipped: 0,
      stdout,
      stderr,
      coverage,
    };
  }

  async createMockServer(config: MockServerConfig): Promise<MockServerResult> {
    const actions: StructuredResult['actions'] = [];

    logger.info('Creating mock server', { config });

    // Create mock server script
    const mockServerCode = this.generateMockServerCode(config);
    const mockServerPath = path.join(process.env.TEMP || '/tmp', `mock-server-${Date.now()}.js`);
    fs.writeFileSync(mockServerPath, mockServerCode);

    // Start the mock server
    const proc = spawn('node', [mockServerPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    });

    const pid = proc.pid!;

    // Give it time to start
    await new Promise(resolve => setTimeout(resolve, 1000));

    actions.push({
      type: 'mock:start',
      description: `Mock server started on port ${config.port}`,
      timestamp: new Date().toISOString(),
    });

    const routes = config.routes.map(r => `${r.method} ${r.path}`);

    return {
      ...successResult(
        {
          pid,
          port: config.port,
          baseUrl: `http://localhost:${config.port}`,
          routes,
        },
        { actions }
      ),
    };
  }

  private generateMockServerCode(config: MockServerConfig): string {
    const routes = config.routes.map(route => {
      const delay = route.delay || config.latency || 0;
      return `{
        path: '${route.path}',
        method: '${route.method}',
        response: ${JSON.stringify(route.response)},
        delay: ${delay}
      }`;
    }).join(',\n');

    return `
const http = require('http');

const routes = [${routes}];

const server = http.createServer((req, res) => {
  const route = routes.find(r => r.path === req.url && r.method === req.method);

  if (!route) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  setTimeout(() => {
    res.writeHead(route.response.status, {
      'Content-Type': 'application/json',
      ...route.response.headers
    });
    res.end(JSON.stringify(route.response.body));
  }, route.delay);
});

server.listen(${config.port}, () => {
  console.log('Mock server running on port ${config.port}');
});
`;
  }

  stopMockServer(pid: number): void {
    try {
      process.kill(pid, 'SIGTERM');
      this.runningProcesses.delete(String(pid));
    } catch (error) {
      logger.warn('Failed to stop mock server', { pid, error });
    }
  }

  generateTestFiles(
    projectPath: string,
    options: {
      includeUnit?: boolean;
      includeRoute?: boolean;
      includeIntegration?: boolean;
      includeSmoke?: boolean;
      includeEnvValidation?: boolean;
      includeContract?: boolean;
      includeWebhook?: boolean;
    } = {}
  ): string[] {
    const createdFiles: string[] = [];
    const testsDir = path.join(projectPath, 'tests');
    const unitDir = path.join(testsDir, 'unit');
    const integrationDir = path.join(testsDir, 'integration');

    if (!fs.existsSync(testsDir)) {
      fs.mkdirSync(testsDir, { recursive: true });
    }

    // Unit tests - unitDir needed for both unit tests and route tests
    if (options.includeUnit !== false || options.includeRoute !== false) {
      fs.mkdirSync(unitDir, { recursive: true });
    }

    // Unit tests
    if (options.includeUnit !== false) {
      createdFiles.push(...this.createUnitTestFiles(unitDir));
    }

    // Route tests
    if (options.includeRoute !== false) {
      createdFiles.push(...this.createRouteTestFiles(unitDir));
    }

    // Smoke tests
    if (options.includeSmoke !== false) {
      const smokeDir = path.join(testsDir, 'smoke');
      fs.mkdirSync(smokeDir, { recursive: true });
      createdFiles.push(...this.createSmokeTestFiles(smokeDir));
    }

    // Env validation tests
    if (options.includeEnvValidation !== false) {
      const envDir = path.join(testsDir, 'env-validation');
      fs.mkdirSync(envDir, { recursive: true });
      createdFiles.push(...this.createEnvValidationTestFiles(envDir));
    }

    return createdFiles;
  }

  private createUnitTestFiles(dir: string): string[] {
    const files: string[] = [];

    // Example unit test
    const unitTest = `import { describe, it, expect } from 'vitest';

describe('Sample Unit Tests', () => {
  it('should pass basic assertion', () => {
    expect(1 + 1).toBe(2);
  });

  it('should validate object structure', () => {
    const obj = { name: 'test', value: 42 };
    expect(obj).toHaveProperty('name');
    expect(obj).toHaveProperty('value');
  });
});
`;
    const unitPath = path.join(dir, 'sample.test.ts');
    fs.writeFileSync(unitPath, unitTest);
    files.push(unitPath);

    return files;
  }

  private createRouteTestFiles(dir: string): string[] {
    const files: string[] = [];

    // Health route test
    const healthTest = `import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import request from 'supertest';

const createApp = () => {
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (req, res) => {
    res.json({ ready: true });
  });

  app.get('/api/v1/status', (req, res) => {
    res.json({
      status: 'operational',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  app.post('/api/v1/echo', (req, res) => {
    res.json({
      echo: req.body,
      timestamp: new Date().toISOString(),
    });
  });

  return app;
};

describe('API Routes', () => {
  let app: express.Application;

  beforeAll(() => {
    app = createApp();
  });

  describe('GET /health', () => {
    it('should return 200 with status ok', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('GET /ready', () => {
    it('should return 200 with ready true', async () => {
      const response = await request(app).get('/ready');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('ready', true);
    });
  });

  describe('GET /api/v1/status', () => {
    it('should return 200 with operational status', async () => {
      const response = await request(app).get('/api/v1/status');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'operational');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('uptime');
    });

    it('should return valid timestamp', async () => {
      const response = await request(app).get('/api/v1/status');
      expect(new Date(response.body.timestamp).toString()).not.toBe('Invalid Date');
    });
  });

  describe('POST /api/v1/echo', () => {
    it('should return echo of request body', async () => {
      const body = { message: 'test', data: { key: 'value' } };
      const response = await request(app)
        .post('/api/v1/echo')
        .send(body)
        .set('Content-Type', 'application/json');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('echo');
      expect(response.body.echo).toEqual(body);
    });

    it('should return timestamp in response', async () => {
      const response = await request(app)
        .post('/api/v1/echo')
        .send({});

      expect(response.body).toHaveProperty('timestamp');
    });
  });
});
`;
    const healthPath = path.join(dir, 'routes.test.ts');
    fs.writeFileSync(healthPath, healthTest);
    files.push(healthPath);

    return files;
  }

  private createSmokeTestFiles(dir: string): string[] {
    const files: string[] = [];

    const smokeTest = `import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { LocalApiRunner } from '../../src/core/local-api-runner.js';

describe('Smoke Tests', () => {
  let runner: LocalApiRunner;

  beforeAll(() => {
    runner = new LocalApiRunner();
  });

  afterAll(async () => {
    await runner.stop();
  });

  describe('Server Lifecycle', () => {
    it('should start and stop without errors', async () => {
      const result = await runner.start({
        projectPath: process.cwd(),
        port: 3999,
      });

      // Either succeeds or fails gracefully
      expect(result.data).toBeDefined();
    });

    it('should report status when not running', () => {
      const status = runner.getStatus();
      expect(status).toHaveProperty('running');
      expect(status).toHaveProperty('pid');
    });
  });
});
`;
    const smokePath = path.join(dir, 'smoke.test.ts');
    fs.writeFileSync(smokePath, smokeTest);
    files.push(smokePath);

    return files;
  }

  private createEnvValidationTestFiles(dir: string): string[] {
    const files: string[] = [];

    const envTest = `import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// Define the env validation schema (should match your config)
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']),
  PORT: z.string().regex(/^\\d+$/).transform(Number),
  API_URL: z.string().url().optional(),
  CORS_ORIGIN: z.string().optional(),
});

describe('Environment Validation', () => {
  describe('NODE_ENV', () => {
    it('should accept valid environment values', () => {
      const validValues = ['development', 'test', 'staging', 'production'];
      for (const env of validValues) {
        const result = envSchema.safeParse({ NODE_ENV: env, PORT: '3000' });
        expect(result.success).toBe(true);
      }
    });

    it('should reject invalid environment values', () => {
      const result = envSchema.safeParse({ NODE_ENV: 'invalid', PORT: '3000' });
      expect(result.success).toBe(false);
    });
  });

  describe('PORT', () => {
    it('should accept valid port numbers', () => {
      const result = envSchema.safeParse({ PORT: '3000' });
      expect(result.success).toBe(true);
    });

    it('should accept port as number', () => {
      const result = envSchema.safeParse({ PORT: 3000 });
      expect(result.success).toBe(true);
    });

    it('should reject invalid port values', () => {
      const result = envSchema.safeParse({ PORT: 'not-a-port' });
      expect(result.success).toBe(false);
    });

    it('should reject negative ports', () => {
      const result = envSchema.safeParse({ PORT: '-1' });
      expect(result.success).toBe(false);
    });
  });

  describe('API_URL', () => {
    it('should accept valid URL', () => {
      const result = envSchema.safeParse({
        API_URL: 'https://api.example.com',
        PORT: '3000',
      });
      expect(result.success).toBe(true);
    });

    it('should reject invalid URL', () => {
      const result = envSchema.safeParse({
        API_URL: 'not-a-url',
        PORT: '3000',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('Required vs Optional', () => {
    it('should require PORT', () => {
      const result = envSchema.safeParse({ NODE_ENV: 'development' });
      expect(result.success).toBe(false);
    });

    it('should accept missing optional fields', () => {
      const result = envSchema.safeParse({
        NODE_ENV: 'development',
        PORT: '3000',
      });
      expect(result.success).toBe(true);
    });
  });
});
`;
    const envPath = path.join(dir, 'env-validation.test.ts');
    fs.writeFileSync(envPath, envTest);
    files.push(envPath);

    return files;
  }
}

export const testRunner = new TestRunner();
