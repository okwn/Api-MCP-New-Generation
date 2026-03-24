# Testing Strategy

This document outlines the testing approach for API projects managed by the API MCP Server.

## Overview

The testing system provides comprehensive test execution, mock server creation, project readiness inspection, and test file generation capabilities.

## Test Types

### Unit Tests (`unit`)
Unit tests verify individual components and functions in isolation. They use mocking to dependencies and focus on business logic validation.

**Location:** `tests/unit/`

**When to use:**
- Testing utility functions
- Testing validation logic
- Testing data transformations
- Testing business rules

### Route Tests (`route`)
Route tests verify API endpoint behavior including request/response handling, status codes, and payload validation.

**Location:** `tests/unit/routes.test.ts`

**When to use:**
- Testing HTTP endpoints
- Testing request parsing
- Testing response formatting
- Testing routing logic

### Integration Tests (`integration`)
Integration tests verify that multiple components work together correctly, including database interactions and external service communication.

**Location:** `tests/integration/`

**When to use:**
- Testing database queries
- Testing service-to-service communication
- Testing end-to-end workflows
- Testing data persistence

### Smoke Tests (`smoke`)
Smoke tests provide a quick validation that the API service starts correctly and basic endpoints respond.

**Location:** `tests/smoke/`

**When to use:**
- Quick sanity checks before deployment
- Post-deployment verification
- CI/CD pipeline validation
- Health checks

### Environment Validation Tests (`env-validation`)
Environment validation tests verify that environment variables are correctly defined and validated using Zod schemas.

**Location:** `tests/env-validation/`

**When to use:**
- Validating required environment variables
- Testing environment configuration
- Verifying schema validation rules
- Testing optional vs required variables

### Contract Tests (`contract`)
Contract tests verify that API responses match expected schemas and specifications.

**Location:** `tests/contract/`

**When to use:**
- Validating API response schemas
- Ensuring backward compatibility
- Testing API versioning
- Verifying data contracts

### Webhook Tests (`webhook`)
Webhook tests verify webhook handling, payload processing, and signature validation.

**Location:** `tests/webhook/`

**When to use:**
- Testing webhook receivers
- Validating webhook signatures
- Testing webhook retry logic
- Testing payload processing

## Running Tests

### Run All Tests
```
run_api_tests with testType: "all"
```

### Run Specific Test Type
```
run_api_tests with testType: "unit"
run_api_tests with testType: "route"
run_api_tests with testType: "integration"
```

### Run with Coverage
```
run_api_tests with testType: "all", coverage: true
```

### Run in Watch Mode
```
run_api_tests with testType: "unit", watch: true
```

### Filter by Test Name
```
run_api_tests with testType: "unit", testName: "health"
```

### Use Specific Reporter
```
run_api_tests with reporter: "json"  # or "spec" or "verbose"
```

## Mock Server

The mock server enables testing without external dependencies by simulating external APIs.

### Creating a Mock Server
```
create_mock_server with:
  name: "external-api"
  port: 3333
  routes: [
    {
      path: "/api/data"
      method: "GET"
      response: {
        status: 200
        body: { data: "mocked" }
      }
    }
  ]
```

### Adding Response Delays
```
create_mock_server with:
  routes: [
    {
      path: "/slow"
      method: "GET"
      response: { status: 200, body: { result: "delayed" } }
      delay: 2000  # milliseconds
    }
  ]
```

### Adding Global Latency
```
create_mock_server with:
  latency: 500
  routes: [...]
```

### Stopping a Mock Server
```
stop_mock_server with pid: <process_id>
```

## Project Readiness Inspection

The readiness inspector analyzes a project and provides a score with recommendations.

### Running Inspection
```
inspect_project_api_readiness with projectPath: "/path/to/project"
```

### Readiness Checks
The inspector checks for:
- **Test Coverage**: Unit, integration, smoke, env-validation, contract, webhook tests
- **Health Endpoint**: Presence of `/health` endpoint
- **Environment Validation**: Zod-based env validation
- **Error Handler**: Centralized error handling middleware
- **Timeout Handling**: Request timeout configuration
- **API Documentation**: OpenAPI/Swagger documentation
- **Mock Server Setup**: Mock server for external APIs
- **Contract Tests**: API contract validation tests
- **Webhook Simulation**: Webhook handling tests

### Readiness Score
- **100%**: Ready - All checks pass
- **50-99%**: Partial - Some items need attention
- **<50%**: Not Ready - Significant gaps detected

## Test File Generation

Generate standard test templates for a project:

### Generate All Test Types
```
generate_test_files with projectPath: "/path/to/project"
```

### Generate Specific Test Types
```
generate_test_files with:
  projectPath: "/path/to/project"
  includeUnit: true
  includeRoute: true
  includeIntegration: false
  includeSmoke: true
  includeEnvValidation: true
  includeContract: false
  includeWebhook: false
```

## Best Practices

### Test Organization
1. Keep unit tests fast (< 100ms each)
2. Use descriptive test names that explain the scenario
3. Follow AAA pattern: Arrange, Act, Assert
4. Group related tests using `describe` blocks

### Mock Server Usage
1. Use mock servers for external API dependencies
2. Match response structure to real API contracts
3. Add realistic delays for timeout testing
4. Clean up mock servers after tests complete

### Readiness Inspection
1. Run inspection before first deployment
2. Address warnings to improve reliability
3. Use recommendations to guide test coverage expansion
4. Track readiness score over time

## Example Test Template

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

describe('API Routes', () => {
  let app: Express.Application;

  beforeAll(() => {
    app = createApp();
  });

  describe('GET /health', () => {
    it('should return 200 with status ok', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
    });
  });
});
```

## CI/CD Integration

The testing tools are designed for CI/CD pipeline integration:

1. **Pull Requests**: Run `run_api_tests` with `testType: "all"` and `reporter: "json"`
2. **Pre-deployment**: Run `inspect_project_api_readiness` to verify project health
3. **Post-deployment**: Run `run_api_tests` with `testType: "smoke"` for smoke tests
4. **Coverage Reports**: Enable `coverage: true` to generate coverage data

## Related Documentation

- [API Testing Tools](./tool-contracts.md#api-testing)
- [Vitest Documentation](https://vitest.dev/)
- [Supertest](https://github.com/ladjs/supertest)
