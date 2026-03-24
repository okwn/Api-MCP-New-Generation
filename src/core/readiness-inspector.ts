import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger.js';
import { successResult, partialResult, StructuredResult } from './results.js';

export interface ReadinessReport {
  status: 'ready' | 'partial' | 'not-ready';
  score: number;
  checks: ReadinessCheck[];
  missing: MissingItems;
  recommendations: string[];
}

export interface ReadinessCheck {
  name: string;
  status: 'pass' | 'fail' | 'warning';
  description: string;
  file?: string;
  details?: string;
}

export interface MissingItems {
  tests: string[];
  healthcheck: boolean;
  envValidation: boolean;
  errorHandler: boolean;
  timeoutHandling: boolean;
  apiDocs: boolean;
  mockServer: boolean;
  contractTests: boolean;
  webhookSimulation: boolean;
}

export interface ProjectReadinessResult extends StructuredResult {
  data: {
    report: ReadinessReport;
    missingTests: string[];
    existingFiles: Record<string, boolean>;
  };
}

export class ReadinessInspector {
  async inspect(projectPath: string): Promise<ProjectReadinessResult> {
    const actions: StructuredResult['actions'] = [];
    const startTime = Date.now();

    logger.info('Inspecting project API readiness', { projectPath });

    actions.push({
      type: 'inspect:start',
      description: 'Starting API readiness inspection',
      timestamp: new Date().toISOString(),
    });

    const checks: ReadinessCheck[] = [];
    const missing: MissingItems = {
      tests: [],
      healthcheck: false,
      envValidation: false,
      errorHandler: false,
      timeoutHandling: false,
      apiDocs: false,
      mockServer: false,
      contractTests: false,
      webhookSimulation: false,
    };

    const existingFiles: Record<string, boolean> = {};

    // Check for test directories and files
    const testChecks = this.checkTestCoverage(projectPath, missing);
    checks.push(...testChecks.checks);
    missing.tests = testChecks.missing;

    // Check for health endpoint
    const healthCheck = this.checkHealthEndpoint(projectPath);
    checks.push(healthCheck);
    missing.healthcheck = healthCheck.status !== 'pass';

    // Check for env validation
    const envCheck = this.checkEnvValidation(projectPath);
    checks.push(envCheck);
    missing.envValidation = envCheck.status !== 'pass';

    // Check for error handler
    const errorCheck = this.checkErrorHandler(projectPath);
    checks.push(errorCheck);
    missing.errorHandler = errorCheck.status !== 'pass';

    // Check for timeout handling
    const timeoutCheck = this.checkTimeoutHandling(projectPath);
    checks.push(timeoutCheck);
    missing.timeoutHandling = timeoutCheck.status !== 'pass';

    // Check for API docs
    const docsCheck = this.checkApiDocs(projectPath);
    checks.push(docsCheck);
    missing.apiDocs = docsCheck.status !== 'pass';

    // Check for mock server setup
    const mockCheck = this.checkMockServer(projectPath);
    checks.push(mockCheck);
    missing.mockServer = mockCheck.status !== 'pass';

    // Check for contract tests
    const contractCheck = this.checkContractTests(projectPath);
    checks.push(contractCheck);
    missing.contractTests = contractCheck.status !== 'pass';

    // Check for webhook simulation
    const webhookCheck = this.checkWebhookSimulation(projectPath);
    checks.push(webhookCheck);
    missing.webhookSimulation = webhookCheck.status !== 'pass';

    // Calculate score
    const passCount = checks.filter(c => c.status === 'pass').length;
    const totalChecks = checks.length;
    const score = Math.round((passCount / totalChecks) * 100);

    // Determine status
    let status: ReadinessReport['status'] = 'ready';
    if (score < 50) status = 'not-ready';
    else if (score < 100) status = 'partial';

    // Generate recommendations
    const recommendations = this.generateRecommendations(checks, missing);

    const duration = Date.now() - startTime;

    actions.push({
      type: 'inspect:complete',
      description: `Inspection completed in ${duration}ms with ${score}% readiness`,
      timestamp: new Date().toISOString(),
    });

    const report: ReadinessReport = {
      status,
      score,
      checks,
      missing,
      recommendations,
    };

    logger.info('Project readiness inspection complete', { projectPath, score, status });

    return {
      ...(status === 'ready' ? successResult({ report, missingTests: missing.tests, existingFiles }, { actions }) : partialResult(
        { report, missingTests: missing.tests, existingFiles },
        `Project readiness is ${status} (${score}%)`,
        checks.filter(c => c.status !== 'pass').map(c => ({
          code: 'CHECK_' + c.name.toUpperCase().replace(/\s/g, '_'),
          message: c.description,
          severity: c.status === 'fail' ? 'high' : 'medium',
        })),
        { actions }
      )) as ProjectReadinessResult,
    };
  }

  private checkTestCoverage(projectPath: string, _missing: MissingItems): {
    checks: ReadinessCheck[];
    missing: string[];
  } {
    const checks: ReadinessCheck[] = [];
    const missing: string[] = [];

    const testDirs = [
      { path: 'tests/unit', name: 'Unit Tests', essential: true },
      { path: 'tests/integration', name: 'Integration Tests', essential: false },
      { path: 'tests/smoke', name: 'Smoke Tests', essential: false },
      { path: 'tests/env-validation', name: 'Env Validation Tests', essential: false },
      { path: 'tests/contract', name: 'Contract Tests', essential: false },
      { path: 'tests/webhook', name: 'Webhook Tests', essential: false },
    ];

    for (const dir of testDirs) {
      const fullPath = path.join(projectPath, dir.path);
      const exists = fs.existsSync(fullPath);

      if (!exists) {
        missing.push(dir.path);
        checks.push({
          name: dir.name,
          status: dir.essential ? 'fail' : 'warning',
          description: `${dir.name} directory not found at ${dir.path}`,
          file: dir.path,
        });
      } else {
        // Check if directory has test files
        const files = this.getTestFiles(fullPath);
        if (files.length === 0) {
          checks.push({
            name: dir.name,
            status: 'warning',
            description: `${dir.name} directory exists but contains no test files`,
            file: dir.path,
          });
        } else {
          checks.push({
            name: dir.name,
            status: 'pass',
            description: `${dir.name} found with ${files.length} test file(s)`,
            file: dir.path,
          });
        }
      }
    }

    // Check for route tests
    const routeTestPath = path.join(projectPath, 'tests/unit/routes.test.ts');

    if (!fs.existsSync(routeTestPath)) {
      missing.push('tests/unit/routes.test.ts');
      checks.push({
        name: 'Route Tests',
        status: 'fail',
        description: 'Route tests not found - should test health, ready, status, and echo endpoints',
        file: 'tests/unit/routes.test.ts',
      });
    } else {
      checks.push({
        name: 'Route Tests',
        status: 'pass',
        description: 'Route tests found',
        file: 'tests/unit/routes.test.ts',
      });
    }

    return { checks, missing };
  }

  private checkHealthEndpoint(projectPath: string): ReadinessCheck {
    const patterns = [
      'src/routes/health.ts',
      'src/routes/health.js',
      'src/api/health.ts',
      'src/api/health.js',
      'routes/health.ts',
      'server/routes/health.ts',
      'app/api/health/route.ts', // Next.js
    ];

    for (const pattern of patterns) {
      if (fs.existsSync(path.join(projectPath, pattern))) {
        return {
          name: 'Health Endpoint',
          status: 'pass',
          description: `Health endpoint found at ${pattern}`,
          file: pattern,
        };
      }
    }

    return {
      name: 'Health Endpoint',
      status: 'fail',
      description: 'Health endpoint not found - expected at routes/health.ts or similar',
    };
  }

  private checkEnvValidation(projectPath: string): ReadinessCheck {
    const patterns = [
      'src/config/index.ts',
      'src/config/env.ts',
      'config/index.ts',
      'config/env.ts',
      'src/env.ts',
      'env.ts',
    ];

    for (const pattern of patterns) {
      const fullPath = path.join(projectPath, pattern);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        // Check if it uses zod or similar validation
        if (content.includes('zod') || content.includes('envSchema') || content.includes('validate')) {
          return {
            name: 'Env Validation',
            status: 'pass',
            description: `Environment validation found at ${pattern}`,
            file: pattern,
          };
        }
      }
    }

    return {
      name: 'Env Validation',
      status: 'fail',
      description: 'Environment validation not found - should use Zod or similar for env validation',
    };
  }

  private checkErrorHandler(projectPath: string): ReadinessCheck {
    const patterns = [
      'src/middleware/errorHandler.ts',
      'src/middleware/error.ts',
      'src/utils/errorHandler.ts',
      'middleware/errorHandler.ts',
    ];

    for (const pattern of patterns) {
      if (fs.existsSync(path.join(projectPath, pattern))) {
        return {
          name: 'Error Handler',
          status: 'pass',
          description: `Error handler found at ${pattern}`,
          file: pattern,
        };
      }
    }

    return {
      name: 'Error Handler',
      status: 'warning',
      description: 'Error handler middleware not found - should have centralized error handling',
    };
  }

  private checkTimeoutHandling(projectPath: string): ReadinessCheck {
    const patterns = [
      'src/middleware/timeout.ts',
      'src/utils/timeout.ts',
      'src/config/timeout.ts',
    ];

    // Check in main files too
    const mainFiles = ['src/index.ts', 'src/server.ts', 'app.ts', 'server.ts'];
    for (const mainFile of mainFiles) {
      const fullPath = path.join(projectPath, mainFile);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        if (content.includes('timeout') || content.includes('AbortController')) {
          return {
            name: 'Timeout Handling',
            status: 'pass',
            description: `Timeout handling found in ${mainFile}`,
            file: mainFile,
          };
        }
      }
    }

    for (const pattern of patterns) {
      if (fs.existsSync(path.join(projectPath, pattern))) {
        return {
          name: 'Timeout Handling',
          status: 'pass',
          description: `Timeout handling found at ${pattern}`,
          file: pattern,
        };
      }
    }

    return {
      name: 'Timeout Handling',
      status: 'warning',
      description: 'Timeout handling not found - should configure request timeouts',
    };
  }

  private checkApiDocs(projectPath: string): ReadinessCheck {
    const patterns = [
      'docs/openapi.json',
      'docs/openapi.yaml',
      'openapi.json',
      'openapi.yaml',
      'swagger.json',
    ];

    for (const pattern of patterns) {
      if (fs.existsSync(path.join(projectPath, pattern))) {
        return {
          name: 'API Documentation',
          status: 'pass',
          description: `API documentation found at ${pattern}`,
          file: pattern,
        };
      }
    }

    return {
      name: 'API Documentation',
      status: 'warning',
      description: 'OpenAPI/Swagger documentation not found',
    };
  }

  private checkMockServer(projectPath: string): ReadinessCheck {
    const patterns = [
      'tests/mocks/server.ts',
      'tests/mocks/api.ts',
      'tests/fixtures/mock-server.ts',
      'mocks/server.ts',
    ];

    for (const pattern of patterns) {
      if (fs.existsSync(path.join(projectPath, pattern))) {
        return {
          name: 'Mock Server',
          status: 'pass',
          description: `Mock server found at ${pattern}`,
          file: pattern,
        };
      }
    }

    return {
      name: 'Mock Server',
      status: 'warning',
      description: 'Mock server setup not found - recommended for external API testing',
    };
  }

  private checkContractTests(projectPath: string): ReadinessCheck {
    const patterns = [
      'tests/contract',
      'tests/api-contract',
      'tests/api-tests',
    ];

    for (const pattern of patterns) {
      const fullPath = path.join(projectPath, pattern);
      if (fs.existsSync(fullPath)) {
        const files = this.getTestFiles(fullPath);
        return {
          name: 'Contract Tests',
          status: files.length > 0 ? 'pass' : 'warning',
          description: files.length > 0
            ? `Contract tests found (${files.length} files)`
            : `Contract tests directory exists but is empty`,
          file: pattern,
        };
      }
    }

    return {
      name: 'Contract Tests',
      status: 'warning',
      description: 'Contract tests not found - recommended for API contract validation',
    };
  }

  private checkWebhookSimulation(projectPath: string): ReadinessCheck {
    const patterns = [
      'tests/webhook',
      'tests/webhook-tests',
      'tests/webhook-simulation',
    ];

    for (const pattern of patterns) {
      const fullPath = path.join(projectPath, pattern);
      if (fs.existsSync(fullPath)) {
        const files = this.getTestFiles(fullPath);
        return {
          name: 'Webhook Simulation',
          status: files.length > 0 ? 'pass' : 'warning',
          description: files.length > 0
            ? `Webhook simulation tests found (${files.length} files)`
            : `Webhook directory exists but is empty`,
          file: pattern,
        };
      }
    }

    return {
      name: 'Webhook Simulation',
      status: 'warning',
      description: 'Webhook simulation tests not found - recommended for webhook handling',
    };
  }

  private getTestFiles(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];

    const files: string[] = [];
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isFile() && (entry.name.endsWith('.test.ts') || entry.name.endsWith('.spec.ts'))) {
        files.push(entry.name);
      }
    }

    return files;
  }

  private generateRecommendations(checks: ReadinessCheck[], missing: MissingItems): string[] {
    const recommendations: string[] = [];

    // Critical missing items
    if (missing.healthcheck) {
      recommendations.push('Add a /health endpoint for liveness checks');
    }

    if (missing.envValidation) {
      recommendations.push('Add Zod-based environment validation in src/config/');
    }

    if (missing.tests.includes('tests/unit')) {
      recommendations.push('Create tests/unit/ directory with route tests');
    }

    if (missing.tests.includes('tests/integration')) {
      recommendations.push('Create tests/integration/ for API integration tests');
    }

    if (missing.tests.includes('tests/smoke')) {
      recommendations.push('Create tests/smoke/ for quick smoke tests');
    }

    // Warnings
    if (missing.errorHandler) {
      recommendations.push('Add errorHandler middleware for centralized error handling');
    }

    if (missing.timeoutHandling) {
      recommendations.push('Add timeout handling middleware to prevent hanging requests');
    }

    if (missing.apiDocs) {
      recommendations.push('Generate OpenAPI documentation using generate_openapi_stub tool');
    }

    if (missing.mockServer) {
      recommendations.push('Create mock server setup in tests/mocks/ for external API testing');
    }

    if (missing.contractTests) {
      recommendations.push('Add contract tests to verify API behavior matches specifications');
    }

    if (missing.webhookSimulation) {
      recommendations.push('Add webhook simulation tests if your API handles webhooks');
    }

    return recommendations;
  }
}

export const readinessInspector = new ReadinessInspector();
