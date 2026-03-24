/**
 * Prepare API for Deployment Prompt
 *
 * Guided workflow for preparing an API project for production deployment.
 * Covers security, monitoring, scaling, and operational readiness.
 */

export interface PrepareApiForDeploymentInput {
  projectPath: string;
  deploymentTarget?: 'vercel' | 'aws-lambda' | 'aws-ecs' | 'docker' | 'kubernetes' | 'railway' | 'render';
  includeMonitoring?: boolean;
  includeCI?: boolean;
  domainName?: string;
}

export interface PrepareApiForDeploymentOutput {
  status: 'success' | 'partial' | 'error';
  checklist: Array<{
    category: string;
    items: Array<{
      task: string;
      status: 'complete' | 'incomplete' | 'na';
      details?: string;
    }>;
  }>;
  files: Array<{
    path: string;
    action: 'created' | 'modified';
  }>;
  envVarsRequired: string[];
  deploymentCommands: string[];
  blockers: string[];
}

export const prepareApiForDeploymentPrompt = {
  name: 'prepare_api_for_deployment',
  description: 'Prepare an API project for production deployment. Covers security checklist, monitoring setup, CI/CD pipeline, environment configuration, and deployment to various targets.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Path to the API project (absolute path)',
      required: true,
    },
    {
      name: 'deploymentTarget',
      description: 'Target deployment platform: vercel, aws-lambda, aws-ecs, docker, kubernetes, railway, render',
      required: false,
    },
    {
      name: 'includeMonitoring',
      description: 'Include monitoring and observability setup (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeCI',
      description: 'Include CI/CD pipeline configuration (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'domainName',
      description: 'Custom domain name for the API (optional)',
      required: false,
    },
  ],

  getActionPlan: (input: PrepareApiForDeploymentInput): string => {
    const target = input.deploymentTarget || 'docker';

    return `
# Prepare API for Deployment Action Plan

## Project: ${input.projectPath}
## Deployment Target: ${target}
## Domain: ${input.domainName || 'Not specified'}

## Phase 1: Security Checklist

### Environment Variables
- [ ] All secrets moved to environment variables (never hardcoded)
- [ ] .env file added to .gitignore
- [ ] .env.example created with placeholder values (no real keys)
- [ ] Different env vars for staging vs production

### Authentication & Authorization
- [ ] Auth middleware protects all private endpoints
- [ ] Rate limiting configured on public endpoints
- [ ] CORS configured for specific origins (not '*')
- [ ] Security headers configured (helmet)
- [ ] Input validation on all endpoints (Zod)
- [ ] SQL injection prevention (parameterized queries)
- [ ] No sensitive data in logs

### Dependencies
- [ ] npm audit passes with no high/critical vulnerabilities
- [ ] Outdated packages updated
- [ ] No deprecated packages in use

## Phase 2: Error Handling & Reliability

### Error Handling
- [ ] Global error handler catches all unhandled errors
- [ ] Errors return appropriate HTTP status codes
- [ ] Errors are logged with context (not exposing internals)
- [ ] Client receives safe error messages (not stack traces)

### Healthchecks
- [ ] GET /health returns 200 with status details
- [ ] Healthcheck verifies database connection
- [ ] Healthcheck verifies external service connections
- [ ] Healthcheck is not protected by auth

### Graceful Shutdown
- [ ] Server handles SIGTERM gracefully
- [ ] In-flight requests complete before shutdown
- [ ] Database connections are closed properly

## Phase 3: Monitoring & Observability

${input.includeMonitoring !== false ? `### Logging
- [ ] Structured logging (JSON format)
- [ ] Log levels: error, warn, info, debug
- [ ] Request ID tracking
- [ ] Error logs include stack traces

### Metrics
- [ ] Request latency histogram
- [ ] Request count by endpoint
- [ ] Error rate by endpoint
- [ ] Active connections count

### Tracing
- [ ] OpenTelemetry integration
- [ ] Distributed tracing enabled
- [ ] Trace context propagated to external services

### Alerting
- [ ] Error rate threshold alerts
- [ ] Latency threshold alerts
- [ ] Healthcheck failure alerts` : '[ ] Skipped (includeMonitoring=false)'}

## Phase 4: CI/CD Pipeline

${input.includeCI !== false ? `### GitHub Actions (or your CI provider)
1. Create .github/workflows/deploy.yml
2. Pipeline stages:
   - Install dependencies
   - Run TypeScript type check
   - Run linter
   - Run tests (all types)
   - Run coverage check
   - Build Docker image (or deploy)

### Pre-deployment Checks
- [ ] All tests pass in CI
- [ ] Coverage threshold met
- [ ] No lint errors
- [ ] TypeScript compiles without errors
- [ ] Security audit passes` : '[ ] Skipped (includeCI=false)'}

## Phase 5: Deployment Configuration

### ${target} Deployment
${target === 'vercel' ? `
- [ ] vercel.json configured
- [ ] Build command: npm run build
- [ ] Output directory: dist
- [ ] Environment variables set in Vercel dashboard
- [ ] serverless.yaml created if using serverless functions` : ''}
${target === 'docker' ? `
- [ ] Dockerfile created with multi-stage build
- [ ] docker-compose.yml for local development
- [ ] .dockerignore excludes node_modules and build artifacts
- [ ] Non-root user in container
- [ ] Healthcheck configured in Dockerfile` : ''}
${target === 'aws-lambda' ? `
- [ ] serverless.yml or samconfig.toml created
- [ ] Lambda handler configured
- [ ] API Gateway configured
- [ ] IAM roles defined
- [ ] Environment variables in AWS Secrets Manager` : ''}
${target === 'aws-ecs' ? `
- [ ] Task definition created (ecs-cli)
- [ ] Container port mapping configured
- [ ] Load balancer configured
- [ ] Auto-scaling policies defined
- [ ] IAM task role created` : ''}
${target === 'kubernetes' ? `
- [ ] deployment.yaml created
- [ ] service.yaml created
- [ ] ingress.yaml configured
- [ ] configmap.yaml for env vars (non-sensitive)
- [ ] secret.yaml for sensitive data
- [ ] HorizontalPodAutoscaler configured` : ''}
${target === 'railway' || target === 'render' ? `
- [ ] railway.json or render.yaml created
- [ ] Build command: npm run build
- [ ] Start command: npm start
- [ ] Healthcheck path: /health
- [ ] Environment variables set in dashboard` : ''}

## Phase 6: Production Environment

### Required Environment Variables
NODE_ENV=production
LOG_LEVEL=warn
# Add service-specific env vars here

### Optional Environment Variables
DOMAIN=${input.domainName || ''}
API_VERSION=v1
# Rate limiting
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW_MS=900000

## Phase 7: Documentation
- [ ] API documentation generated (OpenAPI/Swagger)
- [ ] Deployment runbook created
- [ ] Incident response plan documented
- [ ] Rollback procedure documented

## Stop Conditions - ASK FOR CONFIRMATION:
- Before modifying production environment variables
- Before deploying to production (verify staging first)
- Before enabling monitoring/alerting (confirm costs)
- If security issues are found (resolve before deployment)

## Auto-Continue Conditions:
- Files will be created in the project
- Security checklist will be generated
- Deployment configuration will be created
- CI/CD pipeline will be configured
`;
  },
};

export default prepareApiForDeploymentPrompt;
