import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger.js';
import { adapterRegistry } from '../adapters/registry.js';
import { ExternalAdapter } from '../adapters/types.js';

// ============================================================================
// Types
// ============================================================================

export interface Endpoint {
  path: string;
  method: string;
  file: string;
  handler?: string;
  middleware?: string[];
  description?: string;
}

export interface InternalApiModule {
  name: string;
  file: string;
  type: 'http-client' | 'sdk' | 'orm' | 'queue' | 'webhook-client';
  endpoints: string[];
  envVars: string[];
}

export interface ExternalServiceIntegration {
  adapterId: string;
  name: string;
  category: 'storage' | 'database' | 'auth' | 'payments' | 'messaging' | 'infrastructure';
  status: 'configured' | 'referenced' | 'missing';
  envVars: string[];
  files: string[];
  tests?: string[];
}

export interface WebhookEntrypoint {
  path: string;
  method: string;
  file: string;
  handler: string;
  events: string[];
  verifySignature?: boolean;
}

export interface NotificationService {
  name: string;
  file: string;
  type: 'email' | 'sms' | 'push' | 'webhook';
  envVars: string[];
}

export interface EnvVarGroup {
  name: string;
  variables: {
    name: string;
    required: boolean;
    sensitive: boolean;
    description?: string;
  }[];
}

export interface TestCoverage {
  integration: string;
  covered: boolean;
  testFiles: string[];
  lastRun?: string;
}

export interface RiskItem {
  category: 'security' | 'reliability' | 'scalability' | 'compliance';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  affectedComponents: string[];
  mitigation?: string;
}

export interface MissingConfig {
  category: string;
  title: string;
  description: string;
  requiredFor: string[];
  envVars?: string[];
  adapterId?: string;
}

export interface RolloutReadiness {
  overall: 'ready' | 'not-ready' | 'partial';
  checks: {
    name: string;
    status: 'pass' | 'fail' | 'warning';
    details?: string;
  }[];
  blockers: string[];
}

export interface RollbackDependency {
  component: string;
  dependsOn: string[];
  rollbackOrder: number;
  criticality: 'high' | 'medium' | 'low';
}

export interface ApiIntegrationMap {
  generatedAt: string;
  projectPath: string;
  projectType: string;

  // Core map
  localEndpoints: Endpoint[];
  internalModules: InternalApiModule[];
  externalServices: ExternalServiceIntegration[];
  missingIntegrations: ExternalServiceIntegration[];
  authDependencies: string[];
  storageDependencies: string[];
  databaseDependencies: string[];
  webhookEntrypoints: WebhookEntrypoint[];
  notificationServices: NotificationService[];
  envVarGroups: EnvVarGroup[];

  // Quality
  testCoverage: TestCoverage[];

  // Risk & Readiness
  risks: RiskItem[];
  missingConfiguration: MissingConfig[];
  rolloutReadiness: RolloutReadiness;
  rollbackDependencies: RollbackDependency[];

  // Summary
  summary: {
    totalEndpoints: number;
    totalExternalServices: number;
    configuredServices: number;
    missingServices: number;
    overallRiskLevel: string;
    testCoveragePercent: number;
    readinessScore: number;
  };
}

// ============================================================================
// Analysis Functions
// ============================================================================

/**
 * Scan a project directory and generate an API integration map
 */
export async function generateApiIntegrationMap(
  projectPath: string,
  options: {
    includeTests?: boolean;
    includeOptionals?: boolean;
  } = {}
): Promise<ApiIntegrationMap> {
  logger.info('Generating API integration map', { projectPath });

  const { includeTests = true, includeOptionals = true } = options;

  // Initialize result
  const map: ApiIntegrationMap = {
    generatedAt: new Date().toISOString(),
    projectPath,
    projectType: '',

    localEndpoints: [],
    internalModules: [],
    externalServices: [],
    missingIntegrations: [],
    authDependencies: [],
    storageDependencies: [],
    databaseDependencies: [],
    webhookEntrypoints: [],
    notificationServices: [],
    envVarGroups: [],

    testCoverage: [],
    risks: [],
    missingConfiguration: [],
    rolloutReadiness: { overall: 'not-ready', checks: [], blockers: [] },
    rollbackDependencies: [],

    summary: {
      totalEndpoints: 0,
      totalExternalServices: 0,
      configuredServices: 0,
      missingServices: 0,
      overallRiskLevel: 'unknown',
      testCoveragePercent: 0,
      readinessScore: 0,
    },
  };

  // Check if project exists
  if (!fs.existsSync(projectPath)) {
    throw new Error(`Project path does not exist: ${projectPath}`);
  }

  // Detect project type
  map.projectType = detectProjectType(projectPath);

  // Scan for source files
  const sourceFiles = scanSourceFiles(projectPath, includeTests);

  // Analyze endpoints
  map.localEndpoints = findLocalEndpoints(sourceFiles);

  // Analyze internal API modules
  map.internalModules = findInternalApiModules(sourceFiles);

  // Analyze external service integrations
  map.externalServices = analyzeExternalServices(sourceFiles);

  // Find missing but recommended integrations
  map.missingIntegrations = findMissingIntegrations(map.externalServices);

  // Extract auth dependencies
  map.authDependencies = findAuthDependencies(sourceFiles);

  // Extract storage dependencies
  map.storageDependencies = findStorageDependencies(sourceFiles);

  // Extract database dependencies
  map.databaseDependencies = findDatabaseDependencies(sourceFiles);

  // Find webhook entrypoints
  map.webhookEntrypoints = findWebhookEntrypoints(sourceFiles);

  // Find notification services
  map.notificationServices = findNotificationServices(sourceFiles);

  // Group environment variables
  map.envVarGroups = groupEnvVars(map.externalServices);

  // Analyze test coverage
  map.testCoverage = analyzeTestCoverage(sourceFiles, map);

  // Identify risks
  map.risks = identifyRisks(map);

  // Find missing configuration
  map.missingConfiguration = findMissingConfiguration(map);

  // Assess rollout readiness
  map.rolloutReadiness = assessRolloutReadiness(map);

  // Identify rollback dependencies
  map.rollbackDependencies = identifyRollbackDependencies(map);

  // Generate summary
  map.summary = generateSummary(map);

  return map;
}

/**
 * Detect the type of project
 */
function detectProjectType(projectPath: string): string {
  const packageJsonPath = path.join(projectPath, 'package.json');
  const nextConfigPath = path.join(projectPath, 'next.config.js');
  const expressPath = path.join(projectPath, 'src', 'server.ts');
  const fastifyPath = path.join(projectPath, 'src', 'server.ts');

  if (fs.existsSync(packageJsonPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps.next) return 'nextjs';
      if (deps.express) return 'express';
      if (deps.fastify) return 'fastify';
      if (deps.hono) return 'hono';
      if (deps.nestjs) return 'nestjs';
      if (deps.react) return 'react';
      if (deps.vue) return 'vue';
    } catch {
      // Ignore parse errors
    }
  }

  if (fs.existsSync(path.join(projectPath, 'src', 'app'))) return 'nextjs-app-router';
  if (fs.existsSync(path.join(projectPath, 'pages'))) return 'nextjs-pages-router';
  if (fs.existsSync(path.join(projectPath, 'src', 'routes'))) return 'express-typescript';

  return 'node-generic';
}

/**
 * Scan source files in the project
 */
function scanSourceFiles(projectPath: string, includeTests: boolean): string[] {
  const files: string[] = [];
  const extensions = ['.ts', '.tsx', '.js', '.jsx'];
  const testExtensions = ['.test.ts', '.test.tsx', '.spec.ts', '.spec.tsx', '.test.js', '.spec.js'];

  const shouldInclude = (file: string) => {
    if (!includeTests) {
      return !testExtensions.some(ext => file.endsWith(ext));
    }
    return true;
  };

  const scanDir = (dir: string) => {
    if (dir.includes('node_modules') || dir.includes('.next') || dir.includes('dist')) {
      return;
    }

    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name);
          if (extensions.includes(ext) && shouldInclude(fullPath)) {
            files.push(fullPath);
          }
        }
      }
    } catch {
      // Ignore permission errors
    }
  };

  // Start scanning from common source directories
  const sourceDirs = ['src', 'app', 'pages', 'lib', 'utils', 'routes', 'controllers', 'services', 'api'];
  for (const dir of sourceDirs) {
    const fullPath = path.join(projectPath, dir);
    if (fs.existsSync(fullPath)) {
      scanDir(fullPath);
    }
  }

  // Also scan root if package.json exists
  if (fs.existsSync(path.join(projectPath, 'package.json'))) {
    const rootFiles = fs.readdirSync(projectPath);
    for (const file of rootFiles) {
      const fullPath = path.join(projectPath, file);
      if (fs.statSync(fullPath).isFile()) {
        const ext = path.extname(file);
        if (extensions.includes(ext) && shouldInclude(fullPath)) {
          files.push(fullPath);
        }
      }
    }
  }

  return files;
}

/**
 * Find local server endpoints
 */
function findLocalEndpoints(files: string[]): Endpoint[] {
  const endpoints: Endpoint[] = [];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');

    // Express-style endpoints
    const expressRegex = /app\.(get|post|put|patch|delete|options|head)\s*\(\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = expressRegex.exec(content)) !== null) {
      endpoints.push({
        path: match[2],
        method: match[1].toUpperCase(),
        file: file,
        handler: extractHandlerName(content, match.index),
      });
    }

    // Fastify-style endpoints
    const fastifyRegex = /fastify\.(get|post|put|patch|delete|options)\s*\(\s*['"]([^'"]+)['"]/g;
    while ((match = fastifyRegex.exec(content)) !== null) {
      endpoints.push({
        path: match[2],
        method: match[1].toUpperCase(),
        file: file,
        handler: extractHandlerName(content, match.index),
      });
    }

    // Next.js API routes
    const nextjsRegex = /export\s+(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE)\s*\(/g;
    if (nextjsRegex.test(content)) {
      const routePath = file
        .replace(/.*pages|.*app/, '')
        .replace(/\.(ts|tsx|js|jsx)$/, '')
        .replace(/index$/, '/');

      endpoints.push({
        path: routePath || '/',
        method: 'GET/POST/PUT/PATCH/DELETE',
        file: file,
      });
    }

    // Hono-style routes
    const honoRegex = /app\.on\(?\s*\['(GET|POST|PUT|PATCH|DELETE)'[^\]]*['"]([^'"]+)['"]/g;
    while ((match = honoRegex.exec(content)) !== null) {
      endpoints.push({
        path: match[2],
        method: match[1].toUpperCase(),
        file: file,
        handler: extractHandlerName(content, match.index),
      });
    }
  }

  return endpoints;
}

/**
 * Extract handler function name from surrounding context
 */
function extractHandlerName(content: string, index: number): string {
  const before = content.substring(Math.max(0, index - 200), index);
  const after = content.substring(index, index + 200);

  // Look for async function name or arrow function variable
  const funcMatch = before.match(/(?:async\s+)?(?:\w+)\s*(?:=\s*)?(?:async\s*)?(?:\([^)]*\)\s*=>|function\s+(\w+))/);
  if (funcMatch) {
    return funcMatch[1] || 'anonymous';
  }

  return 'anonymous';
}

/**
 * Find internal modules that call APIs
 */
function findInternalApiModules(files: string[]): InternalApiModule[] {
  const modules: InternalApiModule[] = [];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    const relativePath = file.replace(/.*src[\\\/]?/, 'src/');

    // HTTP clients (axios, fetch, node-fetch)
    if (/import\s+.*from\s+['"]axios['"]/.test(content) ||
        /import\s+.*from\s+['"]@\/lib\/axios/.test(content) ||
        /import\s+.*from\s+['"]\.\/axios/.test(content)) {
      modules.push({
        name: path.basename(file),
        file: relativePath,
        type: 'http-client',
        endpoints: extractApiEndpoints(content),
        envVars: extractEnvVars(content, ['API_BASE_URL', 'API_KEY', 'AXIOS_TIMEOUT']),
      });
    }

    // SDK clients
    if (/import\s+.*from\s+['"]stripe['"]/.test(content)) {
      modules.push({
        name: path.basename(file),
        file: relativePath,
        type: 'sdk',
        endpoints: extractSdkMethods(content, 'stripe'),
        envVars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
      });
    }

    if (/import\s+.*from\s+['"]@aws-sdk/.test(content)) {
      modules.push({
        name: path.basename(file),
        file: relativePath,
        type: 'sdk',
        endpoints: extractSdkMethods(content, 'aws'),
        envVars: ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_REGION'],
      });
    }

    if (/import\s+.*from\s+['"]@supabase/.test(content)) {
      modules.push({
        name: path.basename(file),
        file: relativePath,
        type: 'sdk',
        endpoints: extractSdkMethods(content, 'supabase'),
        envVars: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
      });
    }

    // ORM clients (prisma, drizzle)
    if (/import\s+.*from\s+['"]@prisma/.test(content) ||
        /import\s+.*from\s+['"]drizzle['"]/.test(content)) {
      modules.push({
        name: path.basename(file),
        file: relativePath,
        type: 'orm',
        endpoints: [],
        envVars: ['DATABASE_URL'],
      });
    }

    // Queue clients
    if (/import\s+.*from\s+['"]bullmq|['"]kafkajs|['"]amqplib/.test(content)) {
      modules.push({
        name: path.basename(file),
        file: relativePath,
        type: 'queue',
        endpoints: [],
        envVars: extractEnvVars(content, ['REDIS_URL', 'RABBITMQ_URL', 'KAFKA_BROKERS']),
      });
    }
  }

  return modules;
}

/**
 * Extract API endpoints from HTTP client usage
 */
function extractApiEndpoints(content: string): string[] {
  const endpoints: string[] = [];

  // axios calls
  const axiosCallRegex = /axios\.(get|post|put|patch|delete)\s*\(\s*['"]([^'"]+)['"]/g;
  let match;
  while ((match = axiosCallRegex.exec(content)) !== null) {
    endpoints.push(`${match[1].toUpperCase()} ${match[2]}`);
  }

  // fetch calls
  const fetchRegex = /fetch\s*\(\s*['"]([^'"]+)['"]/g;
  while ((match = fetchRegex.exec(content)) !== null) {
    endpoints.push(`GET ${match[1]}`);
  }

  return [...new Set(endpoints)];
}

/**
 * Extract SDK methods being used
 */
function extractSdkMethods(content: string, sdk: string): string[] {
  const methods: string[] = [];
  const patterns: Record<string, RegExp[]> = {
    stripe: [/stripe\.\w+/g, /stripeApi\.\w+/g],
    aws: [/\.send\(\s*new\s+\w+Command/g],
    supabase: [/\.from\(['"]\w+['"]\)/g, /\.storage\.from\(['"]\w+['"]\)/g],
  };

  const sdkPatterns = patterns[sdk] || [];
  for (const pattern of sdkPatterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      methods.push(match[0]);
    }
  }

  return [...new Set(methods)];
}

/**
 * Extract environment variable references
 */
function extractEnvVars(content: string, known: string[]): string[] {
  const vars: string[] = [];
  const regex = /process\.env\.(\w+)/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    vars.push(match[1]);
  }

  return [...new Set([...vars, ...known.filter(v => content.includes(v))])];
}

/**
 * Analyze external service integrations
 */
function analyzeExternalServices(files: string[]): ExternalServiceIntegration[] {
  const services: ExternalServiceIntegration[] = [];
  const contentByFile: Record<string, string> = {};

  // Read all file contents
  for (const file of files) {
    try {
      contentByFile[file] = fs.readFileSync(file, 'utf-8');
    } catch {
      // Ignore
    }
  }

  const allContent = Object.values(contentByFile).join('\n');
  const allFiles = Object.keys(contentByFile);

  // Check each adapter
  for (const adapter of adapterRegistry.getAll()) {
    const integration = checkAdapterIntegration(adapter, contentByFile, allFiles);
    if (integration) {
      services.push(integration);
    }
  }

  return services;
}

/**
 * Check if an adapter is integrated
 */
function checkAdapterIntegration(
  adapter: ExternalAdapter,
  contentByFile: Record<string, string>,
  files: string[]
): ExternalServiceIntegration | null {
  const envVarNames = adapter.envVars.map(v => v.name);
  const relevantFiles = files.filter(f => {
    const content = contentByFile[f] || '';
    return envVarNames.some(v => content.includes(v)) ||
           adapter.integrationTemplate.imports.some(imp => content.includes(imp));
  });

  if (relevantFiles.length === 0) {
    return null;
  }

  const status = relevantFiles.some(f => {
    const content = contentByFile[f] || '';
    return envVarNames.every(v => content.includes(v));
  }) ? 'configured' : 'referenced';

  return {
    adapterId: adapter.id,
    name: adapter.serviceInfo.name,
    category: adapter.category,
    status,
    envVars: envVarNames,
    files: relevantFiles.map(f => f.replace(/.*src[\\\/]?/, 'src/')),
  };
}

/**
 * Find missing but recommended integrations
 */
function findMissingIntegrations(configured: ExternalServiceIntegration[]): ExternalServiceIntegration[] {
  const missing: ExternalServiceIntegration[] = [];
  const configuredIds = new Set(configured.map(s => s.adapterId));

  // Recommendations based on project characteristics
  const recommendations: Array<{ adapterId: string; reason: string }> = [
    { adapterId: 'postgresql', reason: 'Primary database not found' },
    { adapterId: 'jwt', reason: 'No auth solution detected' },
    { adapterId: 'resend', reason: 'Email service not configured' },
  ];

  for (const rec of recommendations) {
    if (!configuredIds.has(rec.adapterId)) {
      const adapter = adapterRegistry.getById(rec.adapterId);
      if (adapter) {
        missing.push({
          adapterId: adapter.id,
          name: adapter.serviceInfo.name,
          category: adapter.category,
          status: 'missing',
          envVars: adapter.envVars.map(v => v.name),
          files: [],
        });
      }
    }
  }

  return missing;
}

/**
 * Find auth dependencies
 */
function findAuthDependencies(files: string[]): string[] {
  const deps: string[] = [];
  const content = files.map(f => {
    try {
      return fs.readFileSync(f, 'utf-8');
    } catch {
      return '';
    }
  }).join('\n');

  const authPatterns = [
    { pattern: /clerk|@clerk/, name: 'Clerk' },
    { pattern: /auth0|@auth0/, name: 'Auth0' },
    { pattern: /supabase.*auth|@supabase.*auth/, name: 'Supabase Auth' },
    { pattern: /jsonwebtoken|jwt/, name: 'JWT' },
    { pattern: /bcrypt|argon2/, name: 'Password Hashing' },
    { pattern: /passport|passport-/, name: 'Passport.js' },
  ];

  for (const { pattern, name } of authPatterns) {
    if (pattern.test(content)) {
      deps.push(name);
    }
  }

  return [...new Set(deps)];
}

/**
 * Find storage dependencies
 */
function findStorageDependencies(files: string[]): string[] {
  const deps: string[] = [];
  const content = files.map(f => {
    try {
      return fs.readFileSync(f, 'utf-8');
    } catch {
      return '';
    }
  }).join('\n');

  const storagePatterns = [
    { pattern: /@aws-sdk.*s3|aws-sdk.*S3/, name: 'AWS S3' },
    { pattern: /@supabase.*storage|supabase.*storage/, name: 'Supabase Storage' },
    { pattern: /cloudflare.*r2|r2.*storage/, name: 'Cloudflare R2' },
    { pattern: /multer|multipart|formidable/, name: 'File Upload (multer)' },
    { pattern: /firebase.*storage|@firebase/, name: 'Firebase Storage' },
  ];

  for (const { pattern, name } of storagePatterns) {
    if (pattern.test(content)) {
      deps.push(name);
    }
  }

  return [...new Set(deps)];
}

/**
 * Find database dependencies
 */
function findDatabaseDependencies(files: string[]): string[] {
  const deps: string[] = [];
  const content = files.map(f => {
    try {
      return fs.readFileSync(f, 'utf-8');
    } catch {
      return '';
    }
  }).join('\n');

  const dbPatterns = [
    { pattern: /@prisma|prisma-client/, name: 'Prisma' },
    { pattern: /drizzle|drizzle-orm/, name: 'Drizzle ORM' },
    { pattern: /mongoose|mongodb/, name: 'MongoDB' },
    { pattern: /sequelize|mssql/, name: 'Sequelize/SQL Server' },
    { pattern: /typeorm|pg.*pool/, name: 'TypeORM/PostgreSQL' },
    { pattern: /@supabase.*postgres|supabase.*database/, name: 'Supabase PostgreSQL' },
    { pattern: /mysql2|mysql.*client/, name: 'MySQL' },
    { pattern: /redis|ioredis/, name: 'Redis' },
  ];

  for (const { pattern, name } of dbPatterns) {
    if (pattern.test(content)) {
      deps.push(name);
    }
  }

  return [...new Set(deps)];
}

/**
 * Find webhook entrypoints
 */
function findWebhookEntrypoints(files: string[]): WebhookEntrypoint[] {
  const webhooks: WebhookEntrypoint[] = [];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    const relativePath = file.replace(/.*src[\\\/]?/, 'src/');

    // Stripe webhooks
    if (content.includes('stripe') && content.includes('webhook')) {
      webhooks.push({
        path: extractWebhookPath(content, 'stripe'),
        method: 'POST',
        file: relativePath,
        handler: extractHandlerName(content, content.indexOf('webhook')),
        events: extractWebhookEvents(content, 'stripe'),
        verifySignature: content.includes('constructEvent') || content.includes('verifyEvent'),
      });
    }

    // Twilio webhooks
    if (content.includes('twilio') && content.includes('webhook')) {
      webhooks.push({
        path: extractWebhookPath(content, 'twilio'),
        method: 'POST',
        file: relativePath,
        handler: extractHandlerName(content, content.indexOf('webhook')),
        events: extractWebhookEvents(content, 'twilio'),
        verifySignature: content.includes('validateSignature') || content.includes('validateRequest'),
      });
    }

    // GitHub webhooks
    if (content.includes('github') && content.includes('webhook')) {
      webhooks.push({
        path: extractWebhookPath(content, 'github'),
        method: 'POST',
        file: relativePath,
        handler: extractHandlerName(content, content.indexOf('webhook')),
        events: ['push', 'pull_request', 'issues'],
        verifySignature: content.includes('verifySignature') || content.includes('validatePayload'),
      });
    }

    // Custom webhook handlers
    if (/webhook|webhook.*handler|handleWebhook/i.test(content) &&
        !webhooks.some(w => w.file === relativePath)) {
      const match = content.match(/(?:app|router)\.(post|put|patch)\s*\(\s*['"]([^'"]*webhook[^'"]*)['"]/i);
      if (match) {
        webhooks.push({
          path: match[2] || '/webhook',
          method: match[1].toUpperCase(),
          file: relativePath,
          handler: 'webhookHandler',
          events: ['unknown'],
          verifySignature: content.includes('verify') || content.includes('signature'),
        });
      }
    }
  }

  return webhooks;
}

/**
 * Extract webhook path from content
 */
function extractWebhookPath(content: string, provider: string): string {
  const patterns: Record<string, RegExp[]> = {
    stripe: [/\/webhooks?\/stripe/i],
    twilio: [/\/webhooks?\/twilio/i, /\/twilio.*webhook/i],
    github: [/\/webhooks?\/github/i, /\/github.*webhook/i],
  };

  const providerPatterns = patterns[provider] || [];
  for (const pattern of providerPatterns) {
    const match = content.match(pattern);
    if (match) {
      return match[0];
    }
  }

  return `/webhooks/${provider}`;
}

/**
 * Extract webhook events from content
 */
function extractWebhookEvents(content: string, provider: string): string[] {
  const events: string[] = [];

  if (provider === 'stripe') {
    const eventMatches = content.match(/'payment_intent\.\w+'|"payment_intent\.\w+"|event\.type/g);
    if (eventMatches) {
      events.push(...eventMatches.map(e => e.replace(/['"]/g, '')));
    }
  }

  if (provider === 'twilio') {
    if (content.includes('message')) events.push('message.created');
    if (content.includes('call')) events.push('call.created');
  }

  return [...new Set(events)];
}

/**
 * Find notification services
 */
function findNotificationServices(files: string[]): NotificationService[] {
  const services: NotificationService[] = [];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    const relativePath = file.replace(/.*src[\\\/]?/, 'src/');

    // Email services
    if (content.includes('resend')) {
      services.push({
        name: 'Resend',
        file: relativePath,
        type: 'email',
        envVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
      });
    }

    if (content.includes('sendgrid') || content.includes('@sendgrid')) {
      services.push({
        name: 'SendGrid',
        file: relativePath,
        type: 'email',
        envVars: ['SENDGRID_API_KEY', 'SENDGRID_FROM_EMAIL'],
      });
    }

    if (content.includes('nodemailer') || content.includes('nodemailer')) {
      services.push({
        name: 'Nodemailer',
        file: relativePath,
        type: 'email',
        envVars: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'],
      });
    }

    // SMS services
    if (content.includes('twilio')) {
      services.push({
        name: 'Twilio SMS',
        file: relativePath,
        type: 'sms',
        envVars: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER'],
      });
    }

    if (content.includes('nexmo') || content.includes('vonage')) {
      services.push({
        name: 'Vonage SMS',
        file: relativePath,
        type: 'sms',
        envVars: ['VONAGE_API_KEY', 'VONAGE_API_SECRET'],
      });
    }

    // Push notifications
    if (content.includes('firebase') && content.includes('messaging')) {
      services.push({
        name: 'Firebase Cloud Messaging',
        file: relativePath,
        type: 'push',
        envVars: ['FCM_SERVER_KEY', 'FIREBASE_PROJECT_ID'],
      });
    }

    if (content.includes('one-signal') || content.includes('OneSignal')) {
      services.push({
        name: 'OneSignal',
        file: relativePath,
        type: 'push',
        envVars: ['ONESIGNAL_APP_ID', 'ONESIGNAL_API_KEY'],
      });
    }
  }

  return services;
}

/**
 * Group environment variables
 */
function groupEnvVars(services: ExternalServiceIntegration[]): EnvVarGroup[] {
  const groups: EnvVarGroup[] = [];
  const varToService: Record<string, string> = {};

  // Map vars to services
  for (const service of services) {
    for (const envVar of service.envVars) {
      varToService[envVar] = service.name;
    }
  }

  // Group by service
  const serviceVars: Record<string, string[]> = {};
  for (const [varName, serviceName] of Object.entries(varToService)) {
    if (!serviceVars[serviceName]) {
      serviceVars[serviceName] = [];
    }
    serviceVars[serviceName].push(varName);
  }

  for (const [serviceName, varNames] of Object.entries(serviceVars)) {
    const adapter = adapterRegistry.getAll().find(a => a.serviceInfo.name === serviceName);
    const vars = varNames.map(name => {
      const adapterVar = adapter?.envVars.find(v => v.name === name);
      return {
        name,
        required: adapterVar?.required ?? false,
        sensitive: adapterVar?.sensitive ?? false,
        description: adapterVar?.description,
      };
    });

    groups.push({
      name: serviceName,
      variables: vars,
    });
  }

  return groups;
}

/**
 * Analyze test coverage
 */
function analyzeTestCoverage(
  files: string[],
  map: ApiIntegrationMap
): TestCoverage[] {
  const coverage: TestCoverage[] = [];
  const testFiles = files.filter(f =>
    f.includes('.test.') || f.includes('.spec.') ||
    f.includes('__tests__') || f.includes('tests/')
  );

  // Check coverage for each external service
  for (const service of map.externalServices) {
    const serviceTestFiles = testFiles.filter(f =>
      f.toLowerCase().includes(service.adapterId.toLowerCase()) ||
      f.toLowerCase().includes(service.name.toLowerCase().split(' ')[0].toLowerCase())
    );

    coverage.push({
      integration: service.name,
      covered: serviceTestFiles.length > 0,
      testFiles: serviceTestFiles.map(f => f.replace(/.*src[\\\/]?/, 'src/')),
    });
  }

  // Check webhook test coverage
  for (const webhook of map.webhookEntrypoints) {
    const webhookTestFiles = testFiles.filter(f =>
      f.includes('webhook') &&
      (f.includes(webhook.path.split('/').pop() || '') ||
       f.includes(webhook.handler))
    );

    coverage.push({
      integration: `Webhook: ${webhook.path}`,
      covered: webhookTestFiles.length > 0,
      testFiles: webhookTestFiles.map(f => f.replace(/.*src[\\\/]?/, 'src/')),
    });
  }

  return coverage;
}

/**
 * Identify risks
 */
function identifyRisks(map: ApiIntegrationMap): RiskItem[] {
  const risks: RiskItem[] = [];

  // Check for missing webhook signature verification
  for (const webhook of map.webhookEntrypoints) {
    if (!webhook.verifySignature) {
      risks.push({
        category: 'security',
        severity: 'high',
        title: `Webhook ${webhook.path} lacks signature verification`,
        description: 'Without signature verification, webhooks are vulnerable to spoofing attacks.',
        affectedComponents: [webhook.file],
        mitigation: 'Implement signature verification using the provider\'s SDK methods.',
      });
    }
  }

  // Check for missing test coverage
  for (const coverage of map.testCoverage) {
    if (!coverage.covered) {
      risks.push({
        category: 'reliability',
        severity: 'medium',
        title: `${coverage.integration} lacks test coverage`,
        description: 'Without tests, integration failures may go undetected.',
        affectedComponents: coverage.testFiles,
        mitigation: 'Add integration tests for this service.',
      });
    }
  }

  // Check for missing external services
  if (map.missingIntegrations.length > 0) {
    risks.push({
      category: 'scalability',
      severity: 'low',
      title: 'Missing recommended integrations',
      description: `Consider adding: ${map.missingIntegrations.map(m => m.name).join(', ')}`,
      affectedComponents: [],
      mitigation: 'Review missing integrations and implement as needed.',
    });
  }

  // Check for hardcoded secrets patterns
  for (const file of map.externalServices.flatMap(s => s.files)) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      if (/"[a-f0-9]{32,}"|'[a-f0-9]{32,}'/.test(content)) {
        risks.push({
          category: 'security',
          severity: 'critical',
          title: 'Potential hardcoded secret detected',
          description: 'Found what appears to be a hardcoded secret value.',
          affectedComponents: [file],
          mitigation: 'Move secrets to environment variables.',
        });
      }
    } catch {
      // Ignore
    }
  }

  return risks;
}

/**
 * Find missing configuration
 */
function findMissingConfiguration(map: ApiIntegrationMap): MissingConfig[] {
  const missing: MissingConfig[] = [];

  // Check for missing but needed integrations
  for (const service of map.missingIntegrations) {
    missing.push({
      category: service.category,
      title: `Missing ${service.name}`,
      description: `${service.name} is recommended but not configured.`,
      requiredFor: ['Production deployment'],
      adapterId: service.adapterId,
      envVars: service.envVars,
    });
  }

  // Check for configured but not verified
  for (const service of map.externalServices) {
    if (service.status === 'referenced') {
      missing.push({
        category: service.category,
        title: `${service.name} may not be fully configured`,
        description: 'Environment variables are referenced but integration status is unclear.',
        requiredFor: service.files,
        envVars: service.envVars,
      });
    }
  }

  return missing;
}

/**
 * Assess rollout readiness
 */
function assessRolloutReadiness(map: ApiIntegrationMap): RolloutReadiness {
  const checks: RolloutReadiness['checks'] = [];
  const blockers: string[] = [];

  // Check auth
  if (map.authDependencies.length === 0) {
    checks.push({
      name: 'Authentication',
      status: 'warning',
      details: 'No authentication solution detected',
    });
  } else {
    checks.push({
      name: 'Authentication',
      status: 'pass',
      details: `${map.authDependencies.join(', ')} configured`,
    });
  }

  // Check database
  if (map.databaseDependencies.length === 0) {
    blockers.push('No database configured');
    checks.push({ name: 'Database', status: 'fail', details: 'No database integration found' });
  } else {
    checks.push({
      name: 'Database',
      status: 'pass',
      details: `${map.databaseDependencies.join(', ')} configured`,
    });
  }

  // Check test coverage
  const uncoveredIntegrations = map.testCoverage.filter(c => !c.covered);
  if (uncoveredIntegrations.length > 0) {
    checks.push({
      name: 'Test Coverage',
      status: 'warning',
      details: `${uncoveredIntegrations.length} integration(s) lack tests`,
    });
  } else {
    checks.push({ name: 'Test Coverage', status: 'pass' });
  }

  // Check critical webhooks
  const unverifiedWebhooks = map.webhookEntrypoints.filter(w => !w.verifySignature);
  if (unverifiedWebhooks.length > 0) {
    blockers.push(`${unverifiedWebhooks.length} webhook(s) lack signature verification`);
    checks.push({
      name: 'Webhook Security',
      status: 'fail',
      details: `${unverifiedWebhooks.length} webhook(s) without signature verification`,
    });
  } else {
    checks.push({ name: 'Webhook Security', status: 'pass' });
  }

  // Check environment variables
  const sensitiveVars = map.envVarGroups.flatMap(g =>
    g.variables.filter(v => v.sensitive)
  );
  if (sensitiveVars.length === 0) {
    checks.push({
      name: 'Secrets Management',
      status: 'warning',
      details: 'No sensitive environment variables detected',
    });
  } else {
    checks.push({
      name: 'Secrets Management',
      status: 'pass',
      details: `${sensitiveVars.length} sensitive variable(s) configured`,
    });
  }

  // Determine overall status
  const failCount = checks.filter(c => c.status === 'fail').length;
  const warningCount = checks.filter(c => c.status === 'warning').length;

  let overall: RolloutReadiness['overall'];
  if (failCount > 0) {
    overall = 'not-ready';
  } else if (warningCount > 0) {
    overall = 'partial';
  } else {
    overall = 'ready';
  }

  return { overall, checks, blockers };
}

/**
 * Identify rollback dependencies
 */
function identifyRollbackDependencies(map: ApiIntegrationMap): RollbackDependency[] {
  const dependencies: RollbackDependency[] = [];
  let order = 1;

  // Auth dependency
  if (map.authDependencies.length > 0) {
    dependencies.push({
      component: 'Authentication',
      dependsOn: map.databaseDependencies.length > 0 ? ['Database'] : [],
      rollbackOrder: order++,
      criticality: 'high',
    });
  }

  // Database (usually base dependency)
  if (map.databaseDependencies.length > 0) {
    dependencies.push({
      component: 'Database',
      dependsOn: [],
      rollbackOrder: order++,
      criticality: 'high',
    });
  }

  // Storage
  if (map.storageDependencies.length > 0) {
    dependencies.push({
      component: 'Storage',
      dependsOn: ['Database'],
      rollbackOrder: order++,
      criticality: 'medium',
    });
  }

  // External services
  for (const service of map.externalServices) {
    dependencies.push({
      component: service.name,
      dependsOn: service.category === 'storage' ? ['Storage'] :
                 service.category === 'database' ? ['Database'] : [],
      rollbackOrder: order++,
      criticality: service.category === 'payments' ? 'high' : 'medium',
    });
  }

  // Notifications
  if (map.notificationServices.length > 0) {
    dependencies.push({
      component: 'Notifications',
      dependsOn: ['Database', 'External Services'],
      rollbackOrder: order++,
      criticality: 'low',
    });
  }

  return dependencies.sort((a, b) => a.rollbackOrder - b.rollbackOrder);
}

/**
 * Generate summary
 */
function generateSummary(map: ApiIntegrationMap): ApiIntegrationMap['summary'] {
  const totalEndpoints = map.localEndpoints.length;
  const totalExternalServices = map.externalServices.length + map.missingIntegrations.length;
  const configuredServices = map.externalServices.filter(s => s.status === 'configured').length;
  const missingServices = map.missingIntegrations.length;

  const highSeverityRisks = map.risks.filter(r => r.severity === 'high' || r.severity === 'critical').length;
  const overallRiskLevel = highSeverityRisks > 0 ? 'high' :
                         map.risks.length > 0 ? 'medium' : 'low';

  const coveredTests = map.testCoverage.filter(c => c.covered).length;
  const totalTests = map.testCoverage.length;
  const testCoveragePercent = totalTests > 0 ? Math.round((coveredTests / totalTests) * 100) : 0;

  const readinessScore = map.rolloutReadiness.overall === 'ready' ? 100 :
                        map.rolloutReadiness.overall === 'partial' ? 70 : 30;

  return {
    totalEndpoints,
    totalExternalServices,
    configuredServices,
    missingServices,
    overallRiskLevel,
    testCoveragePercent,
    readinessScore,
  };
}

// ============================================================================
// Output Formatters
// ============================================================================

/**
 * Format as JSON
 */
export function formatAsJson(map: ApiIntegrationMap): string {
  return JSON.stringify(map, null, 2);
}

/**
 * Format as Markdown
 */
export function formatAsMarkdown(map: ApiIntegrationMap): string {
  const lines: string[] = [];

  lines.push(`# API Integration Map`);
  lines.push('');
  lines.push(`**Generated:** ${new Date(map.generatedAt).toLocaleString()}`);
  lines.push(`**Project:** ${map.projectPath}`);
  lines.push(`**Project Type:** ${map.projectType}`);
  lines.push('');

  // Summary
  lines.push(`## Summary`);
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Local Endpoints | ${map.summary.totalEndpoints} |`);
  lines.push(`| External Services | ${map.summary.totalExternalServices} |`);
  lines.push(`| Configured | ${map.summary.configuredServices} |`);
  lines.push(`| Missing | ${map.summary.missingServices} |`);
  lines.push(`| Risk Level | ${map.summary.overallRiskLevel} |`);
  lines.push(`| Test Coverage | ${map.summary.testCoveragePercent}% |`);
  lines.push(`| Readiness Score | ${map.summary.readinessScore}/100 |`);
  lines.push('');

  // Local Endpoints
  if (map.localEndpoints.length > 0) {
    lines.push(`## Local Server Endpoints`);
    lines.push('');
    lines.push(`| Method | Path | Handler | File |`);
    lines.push(`|--------|------|---------|------|`);
    for (const ep of map.localEndpoints) {
      lines.push(`| ${ep.method} | ${ep.path} | ${ep.handler || '-'} | ${ep.file} |`);
    }
    lines.push('');
  }

  // External Services
  if (map.externalServices.length > 0) {
    lines.push(`## External Services`);
    lines.push('');
    lines.push(`| Service | Category | Status | Environment Variables |`);
    lines.push(`|--------|----------|--------|----------------------|`);
    for (const svc of map.externalServices) {
      lines.push(`| ${svc.name} | ${svc.category} | ${svc.status} | ${svc.envVars.join(', ')} |`);
    }
    lines.push('');
  }

  // Missing Integrations
  if (map.missingIntegrations.length > 0) {
    lines.push(`## Missing but Recommended Integrations`);
    lines.push('');
    for (const svc of map.missingIntegrations) {
      lines.push(`### ${svc.name} (${svc.category})`);
      lines.push(`**Required env vars:** ${svc.envVars.join(', ')}`);
      lines.push('');
    }
  }

  // Webhooks
  if (map.webhookEntrypoints.length > 0) {
    lines.push(`## Webhook Entrypoints`);
    lines.push('');
    lines.push(`| Path | Method | Handler | Signature Verified |`);
    lines.push(`|------|--------|---------|-------------------|`);
    for (const wh of map.webhookEntrypoints) {
      lines.push(`| ${wh.path} | ${wh.method} | ${wh.handler} | ${wh.verifySignature ? 'Yes' : 'No'} |`);
    }
    lines.push('');
  }

  // Environment Variables
  if (map.envVarGroups.length > 0) {
    lines.push(`## Environment Variable Groups`);
    lines.push('');
    for (const group of map.envVarGroups) {
      lines.push(`### ${group.name}`);
      lines.push('');
      lines.push(`| Variable | Required | Sensitive |`);
      lines.push(`|----------|----------|-----------|`);
      for (const v of group.variables) {
        lines.push(`| ${v.name} | ${v.required ? 'Yes' : 'No'} | ${v.sensitive ? 'Yes' : 'No'} |`);
      }
      lines.push('');
    }
  }

  // Test Coverage
  lines.push(`## Test Coverage`);
  lines.push('');
  lines.push(`| Integration | Covered | Test Files |`);
  lines.push(`|-------------|---------|------------|`);
  for (const tc of map.testCoverage) {
    lines.push(`| ${tc.integration} | ${tc.covered ? 'Yes' : 'No'} | ${tc.testFiles.length > 0 ? tc.testFiles.join(', ') : '-'} |`);
  }
  lines.push('');

  // Risks
  if (map.risks.length > 0) {
    lines.push(`## Risk Assessment`);
    lines.push('');
    for (const risk of map.risks) {
      lines.push(`### [${risk.severity.toUpperCase()}] ${risk.title}`);
      lines.push(`${risk.description}`);
      lines.push(`**Affected:** ${risk.affectedComponents.join(', ') || 'N/A'}`);
      if (risk.mitigation) {
        lines.push(`**Mitigation:** ${risk.mitigation}`);
      }
      lines.push('');
    }
  }

  // Missing Configuration
  if (map.missingConfiguration.length > 0) {
    lines.push(`## Missing Configuration`);
    lines.push('');
    for (const cfg of map.missingConfiguration) {
      lines.push(`### ${cfg.title}`);
      lines.push(`${cfg.description}`);
      lines.push(`**Required for:** ${cfg.requiredFor.join(', ')}`);
      if (cfg.envVars) {
        lines.push(`**Env vars:** ${cfg.envVars.join(', ')}`);
      }
      lines.push('');
    }
  }

  // Rollout Readiness
  lines.push(`## Rollout Readiness`);
  lines.push('');
  lines.push(`**Overall Status:** ${map.rolloutReadiness.overall.toUpperCase()}`);
  lines.push('');
  lines.push(`| Check | Status | Details |`);
  lines.push(`|-------|--------|---------|`);
  for (const check of map.rolloutReadiness.checks) {
    lines.push(`| ${check.name} | ${check.status} | ${check.details || '-'} |`);
  }
  if (map.rolloutReadiness.blockers.length > 0) {
    lines.push('');
    lines.push(`**Blockers:**`);
    for (const blocker of map.rolloutReadiness.blockers) {
      lines.push(`- ${blocker}`);
    }
  }
  lines.push('');

  // Rollback Dependencies
  if (map.rollbackDependencies.length > 0) {
    lines.push(`## Rollback Dependency Checklist`);
    lines.push('');
    lines.push(`| Order | Component | Depends On | Criticality |`);
    lines.push(`|-------|-----------|------------|-------------|`);
    for (const dep of map.rollbackDependencies) {
      lines.push(`| ${dep.rollbackOrder} | ${dep.component} | ${dep.dependsOn.join(', ') || 'None'} | ${dep.criticality} |`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format as Mermaid diagram
 */
export function formatAsMermaid(map: ApiIntegrationMap): string {
  const lines: string[] = [];

  lines.push(`# API Integration Map - ${map.projectType}`);
  lines.push('');
  lines.push(`## Component Diagram`);

  lines.push('```mermaid');
  lines.push('flowchart TB');

  // Client apps
  lines.push('    subgraph Client["Client Applications"]');
  lines.push('        browser[Browser]');
  lines.push('        mobile[Mobile App]');
  lines.push('    end');

  // Local server
  lines.push('');
  lines.push('    subgraph Server["Local API Server"]');

  for (const ep of map.localEndpoints.slice(0, 10)) {
    const epId = ep.path.replace(/[\/\-]/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
    lines.push(`        ${epId}["${ep.method} ${ep.path}"]`);
  }

  if (map.localEndpoints.length > 10) {
    lines.push(`        moreEndpoints["... and ${map.localEndpoints.length - 10} more"]`);
  }

  lines.push('    end');

  // External services by category
  const categories = ['database', 'storage', 'auth', 'payments', 'messaging'];

  for (const cat of categories) {
    const services = map.externalServices.filter(s => s.category === cat);
    if (services.length > 0) {
      lines.push('');
      lines.push(`    subgraph ${cat}["${cat.charAt(0).toUpperCase() + cat.slice(1)}"]`);

      for (const svc of services) {
        lines.push(`        ${svc.adapterId.replace(/[\-]/g, '_')}["${svc.name}"]`);
      }

      lines.push('    end');
    }
  }

  // Webhooks
  if (map.webhookEntrypoints.length > 0) {
    lines.push('');
    lines.push('    subgraph Webhooks["Webhook Entrypoints"]');

    for (const wh of map.webhookEntrypoints) {
      const whId = wh.path.replace(/[\/\-]/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
      lines.push(`        ${whId}["${wh.path}"]`);
    }

    lines.push('    end');
  }

  // Connections
  lines.push('');
  lines.push('    browser --> Server');
  lines.push('    mobile --> Server');

  if (map.databaseDependencies.length > 0) {
    lines.push('    Server --> database');
  }

  if (map.storageDependencies.length > 0) {
    lines.push('    Server --> storage');
  }

  if (map.authDependencies.length > 0) {
    lines.push('    Server --> auth');
  }

  if (map.notificationServices.length > 0) {
    lines.push('    Server --> messaging');
  }

  for (const wh of map.webhookEntrypoints) {
    const whId = wh.path.replace(/[\/\-]/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
    lines.push(`    Server --> ${whId}`);
  }

  lines.push('```');

  // Sequence diagram for critical path
  lines.push('');
  lines.push('## Critical Request Flow');
  lines.push('');
  lines.push('```mermaid');
  lines.push('sequenceDiagram');
  lines.push('    participant Client');
  lines.push('    participant API as API Server');

  for (const dep of map.rollbackDependencies.filter(d => d.criticality === 'high')) {
    lines.push(`    participant ${dep.component.replace(/[\s\-]/g, '')} as ${dep.component}`);
  }

  lines.push('');
  lines.push('    Client->>API: Request');
  lines.push('    API->>API: Authenticate');

  for (const dep of map.rollbackDependencies.filter(d => d.criticality === 'high' && d.component !== 'Authentication')) {
    const depName = dep.component.replace(/[\s\-]/g, '');
    if (dep.dependsOn.length === 0) {
      lines.push(`    API->>${depName}: ${dep.component}`);
    } else {
      lines.push(`    API->>${depName}: Query/Call`);
    }
  }

  lines.push('    API-->>Client: Response');
  lines.push('```');

  // Deployment status
  lines.push('');
  lines.push('## Deployment Status');
  lines.push('');
  lines.push('```mermaid');
  lines.push('gantt');
  lines.push('    title Rollout Sequence');
  lines.push('    dateFormat X');
  lines.push('    axisFormat %s');
  lines.push('');
  lines.push('    section Dependencies');

  for (const dep of map.rollbackDependencies) {
    const start = (dep.rollbackOrder - 1) * 10;
    const duration = 10;
    lines.push(`    ${dep.component}:dep${dep.rollbackOrder}, ${start}, ${duration}d`);
  }

  lines.push('```');

  return lines.join('\n');
}

export default {
  generateApiIntegrationMap,
  formatAsJson,
  formatAsMarkdown,
  formatAsMermaid,
};
