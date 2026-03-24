/**
 * Build Test Pipeline Prompt
 *
 * Guided workflow for building a comprehensive API testing pipeline.
 * Sets up unit, integration, smoke, contract, and environment validation tests.
 */

export interface BuildTestPipelineInput {
  projectPath: string;
  testFramework?: 'vitest' | 'jest';
  includeUnit?: boolean;
  includeIntegration?: boolean;
  includeSmoke?: boolean;
  includeContract?: boolean;
  includeEnvValidation?: boolean;
  includeWebhook?: boolean;
  coverageThreshold?: number;
}

export interface BuildTestPipelineOutput {
  status: 'success' | 'partial' | 'error';
  testFiles: Array<{
    path: string;
    type: 'unit' | 'integration' | 'smoke' | 'contract' | 'env-validation' | 'webhook';
  }>;
  scripts: Record<string, string>;
  vitestConfig?: Record<string, unknown>;
  coverageThreshold: number;
  blockers: string[];
}

export const buildTestPipelinePrompt = {
  name: 'build_test_pipeline',
  description: 'Build a comprehensive API testing pipeline with unit tests, integration tests, smoke tests, contract tests, and environment validation tests.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Path to the API project (absolute path)',
      required: true,
    },
    {
      name: 'testFramework',
      description: 'Test framework to use: vitest (default) or jest',
      required: false,
      default: 'vitest',
    },
    {
      name: 'includeUnit',
      description: 'Include unit test templates (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeIntegration',
      description: 'Include integration test templates (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeSmoke',
      description: 'Include smoke test templates (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeContract',
      description: 'Include API contract test templates (default: false)',
      required: false,
      default: 'false',
    },
    {
      name: 'includeEnvValidation',
      description: 'Include environment validation tests (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeWebhook',
      description: 'Include webhook test templates (default: false)',
      required: false,
      default: 'false',
    },
    {
      name: 'coverageThreshold',
      description: 'Minimum coverage threshold percentage (default: 70)',
      required: false,
      default: '70',
    },
  ],

  getActionPlan: (input: BuildTestPipelineInput): string => {
    const framework = input.testFramework || 'vitest';
    const coverage = input.coverageThreshold || 70;

    return `
# Build Test Pipeline Action Plan

## Project: ${input.projectPath}
## Test Framework: ${framework}
## Coverage Threshold: ${coverage}%

## Phase 1: Test Infrastructure

### Vitest Setup
1. Install: vitest, @vitest/coverage-v8, happy-dom, msw
2. Create vitest.config.ts with:
   - testEnvironment: 'node' (or 'happy-dom' for DOM)
   - globals: true
   - coverage: { threshold: ${coverage}, provider: 'v8' }
   - include: ['tests/**/*.test.ts']
   - exclude: ['node_modules']

### Jest Setup (if selected)
1. Install: jest, @types/jest, ts-jest, jest-environment-node
2. Create jest.config.js
3. Create jest.setup.ts

## Phase 2: Test Directory Structure
tests/
${input.includeUnit !== false ? '  unit/\n    - route-validation.test.ts\n    - service.test.ts\n    - middleware.test.ts\n    - utils.test.ts' : ''}
${input.includeIntegration !== false ? '  integration/\n    - routes.test.ts\n    - services.test.ts\n    - auth.test.ts' : ''}
${input.includeSmoke !== false ? '  smoke/\n    - healthcheck.test.ts\n    - critical-endpoints.test.ts' : ''}
${input.includeEnvValidation !== false ? '  env-validation/\n    - env.test.ts' : ''}
${input.includeContract !== false ? '  contract/\n    - api-contract.test.ts' : ''}
${input.includeWebhook !== false ? '  webhook/\n    - stripe-webhook.test.ts' : ''}

## Phase 3: Test Utilities

### Test Fixtures
tests/fixtures/:
- sample-request.ts
- sample-response.ts
- mock-env.ts

### Mock Servers
tests/mocks/:
- mock-external-services.ts
- mock-stripe.ts
- mock-s3.ts

### Test Helpers
tests/helpers/:
- setup.ts (global test setup)
- teardown.ts (global teardown)
- generate-jwt.ts

## Phase 4: Unit Test Templates

### Route Validation Tests
- Test Zod schemas validate correctly
- Test invalid input returns proper errors
- Test boundary conditions

### Service Tests
- Test business logic with mocked dependencies
- Test error handling paths
- Test edge cases

### Middleware Tests
- Test auth middleware rejects invalid tokens
- Test auth middleware passes valid tokens
- Test error formatting

## Phase 5: Integration Test Templates

### Route Integration Tests
- Test full request/response cycle
- Test database operations (use transactions)
- Test with real middleware chain

### Service Integration Tests
- Test service with real repository
- Use test database transactions

## Phase 6: Smoke Tests
- GET /health returns 200
- Critical endpoints respond within timeout
- No unhandled errors in logs

## Phase 7: Environment Validation Tests
- Verify all required env vars are set
- Verify env var types are correct
- Verify dependent services are reachable

## Phase 8: npm Scripts
"test": "${framework}",
"test:unit": "${framework} --testPathPattern=unit",
"test:integration": "${framework} --testPathPattern=integration",
"test:smoke": "${framework} --testPathPattern=smoke",
"test:coverage": "${framework} --coverage",
"test:ci": "${framework} --run --coverage"

## Stop Conditions - ASK FOR CONFIRMATION:
- If tests/ directory already exists with files (confirm merge vs overwrite)
- If package has existing test scripts (confirm override vs preserve)
- If coverage threshold seems too high/low (confirm vs adjust)

## Auto-Continue Conditions:
- Test config files will be created
- Test directories will be created
- Missing dependencies will be added to package.json
- Existing test scripts will be preserved unless confirmed to override
`;
  },
};

export default buildTestPipelinePrompt;
