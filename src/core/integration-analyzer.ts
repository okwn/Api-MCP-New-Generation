import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger.js';
import { successResult, warningResult, errorResult, StructuredResult } from './results.js';

export type IntegrationMode = 'standalone-server' | 'monorepo-apps-api' | 'colocated' | 'external-backend';

export interface IntegrationAnalysis {
  mode: IntegrationMode;
  confidence: number;
  existingStructure: {
    hasServer: boolean;
    hasAppsDir: boolean;
    hasSrcDir: boolean;
    hasPagesDir: boolean;
    hasAppDir: boolean;
    hasComponents: boolean;
    hasLib: boolean;
    hasNextConfig: boolean;
    hasViteConfig: boolean;
    hasWebpackConfig: boolean;
  };
  detectedFrameworks: string[];
  packageManager: 'npm' | 'pnpm' | 'yarn' | null;
  recommendedLocation: string;
  conflicts: string[];
  risks: Array<{
    level: 'low' | 'medium' | 'high';
    description: string;
  }>;
}

export interface IntegrationPlan {
  mode: IntegrationMode;
  filesToCreate: Array<{
    path: string;
    description: string;
    content: string;
    overwriteRisk: 'none' | 'low' | 'medium' | 'high';
  }>;
  filesToModify: Array<{
    path: string;
    description: string;
    originalBackup: string;
    patchSummary: string;
  }>;
  dependenciesToInstall: Array<{
    name: string;
    reason: string;
    dev?: boolean;
  }>;
  scriptsToAdd: Array<{
    name: string;
    command: string;
    reason: string;
  }>;
  risks: Array<{
    level: 'low' | 'medium' | 'high';
    description: string;
    mitigation: string;
  }>;
  rollbackNotes: string[];
  nextRecommendedTests: string[];
}

export interface IntegrationResult extends StructuredResult {
  data: {
    analysis: IntegrationAnalysis;
    plan: IntegrationPlan;
    changeReport: {
      filesCreated: string[];
      filesModified: string[];
      dependenciesInstalled: string[];
      scriptsAdded: string[];
      totalChanges: number;
    };
    diffSummary: {
      additions: number;
      modifications: number;
      deletions: number;
    };
    verificationResults?: {
      buildPasses: boolean;
      apiStartable: boolean;
      frontendCanReachApi: boolean;
      errors: string[];
    };
  };
}

export class IntegrationAnalyzer {
  async analyze(projectPath: string): Promise<IntegrationAnalysis> {
    logger.info('Analyzing project for API integration', { projectPath });

    const structure = this.analyzeProjectStructure(projectPath);
    const frameworks = this.detectFrameworks(projectPath);
    const packageManager = this.detectPackageManager(projectPath);
    const mode = this.determineIntegrationMode(structure, projectPath);
    const recommendedLocation = this.getRecommendedLocation(mode, projectPath);
    const conflicts = this.findConflicts(structure, mode, projectPath);
    const risks = this.assessRisks(structure, mode, conflicts);

    logger.info('Project analysis complete', { mode, confidence: mode ? 85 : 50 });

    return {
      mode,
      confidence: mode ? 85 : 50,
      existingStructure: structure,
      detectedFrameworks: frameworks,
      packageManager,
      recommendedLocation,
      conflicts,
      risks,
    };
  }

  generatePlan(
    projectPath: string,
    analysis: IntegrationAnalysis,
    options: {
      includeApiClient?: boolean;
      includeEnvExamples?: boolean;
      includeErrorBoundary?: boolean;
      apiTemplate?: 'express' | 'fastify' | 'hono';
    } = {}
  ): IntegrationPlan {
    const plan: IntegrationPlan = {
      mode: analysis.mode,
      filesToCreate: [],
      filesToModify: [],
      dependenciesToInstall: [],
      scriptsToAdd: [],
      risks: [],
      rollbackNotes: [],
      nextRecommendedTests: [],
    };

    // Add risks from analysis
    plan.risks = analysis.risks.map(r => ({
      ...r,
      mitigation: this.getRiskMitigation(r),
    }));

    // Generate based on mode
    switch (analysis.mode) {
      case 'standalone-server':
        this.planStandaloneServer(projectPath, plan, options);
        break;
      case 'monorepo-apps-api':
        this.planMonorepoAppsApi(projectPath, plan, options);
        break;
      case 'colocated':
        this.planColocated(projectPath, plan, options);
        break;
      case 'external-backend':
        this.planExternalBackend(projectPath, plan, options);
        break;
    }

    // Add frontend integration helpers if applicable
    if (analysis.existingStructure.hasSrcDir || analysis.existingStructure.hasPagesDir ||
        analysis.existingStructure.hasAppDir) {
      this.addFrontendHelpers(projectPath, plan, analysis, options);
    }

    // Add rollback notes
    plan.rollbackNotes = this.generateRollbackNotes(plan);

    // Add recommended tests
    plan.nextRecommendedTests = this.generateRecommendedTests(analysis, plan);

    return plan;
  }

  private analyzeProjectStructure(projectPath: string): IntegrationAnalysis['existingStructure'] {
    return {
      hasServer: fs.existsSync(path.join(projectPath, 'server')),
      hasAppsDir: fs.existsSync(path.join(projectPath, 'apps')),
      hasSrcDir: fs.existsSync(path.join(projectPath, 'src')),
      hasPagesDir: fs.existsSync(path.join(projectPath, 'pages')),
      hasAppDir: fs.existsSync(path.join(projectPath, 'app')),
      hasComponents: fs.existsSync(path.join(projectPath, 'components')),
      hasLib: fs.existsSync(path.join(projectPath, 'lib')) || fs.existsSync(path.join(projectPath, 'src/lib')),
      hasNextConfig: fs.existsSync(path.join(projectPath, 'next.config.js')) ||
                     fs.existsSync(path.join(projectPath, 'next.config.mjs')),
      hasViteConfig: fs.existsSync(path.join(projectPath, 'vite.config.ts')) ||
                     fs.existsSync(path.join(projectPath, 'vite.config.js')),
      hasWebpackConfig: fs.existsSync(path.join(projectPath, 'webpack.config.js')),
    };
  }

  private detectFrameworks(projectPath: string): string[] {
    const frameworks: string[] = [];
    const packageJsonPath = path.join(projectPath, 'package.json');

    if (fs.existsSync(packageJsonPath)) {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };

      if (deps.next) frameworks.push('nextjs');
      if (deps.express) frameworks.push('express');
      if (deps.fastify) frameworks.push('fastify');
      if (deps.hono) frameworks.push('hono');
      if (deps.react) frameworks.push('react');
      if (deps.vue) frameworks.push('vue');
      if (deps.svelte) frameworks.push('svelte');
      if (deps.vite) frameworks.push('vite');
      if (deps.webpack) frameworks.push('webpack');
    }

    return frameworks;
  }

  private detectPackageManager(projectPath: string): 'npm' | 'pnpm' | 'yarn' | null {
    if (fs.existsSync(path.join(projectPath, 'pnpm-lock.yaml'))) return 'pnpm';
    if (fs.existsSync(path.join(projectPath, 'yarn.lock'))) return 'yarn';
    if (fs.existsSync(path.join(projectPath, 'package-lock.json'))) return 'npm';
    return null;
  }

  private determineIntegrationMode(
    structure: IntegrationAnalysis['existingStructure'],
    projectPath: string
  ): IntegrationMode {
    // Check for Next.js monorepo pattern (apps/api)
    if (structure.hasAppsDir && fs.existsSync(path.join(projectPath, 'apps', 'api'))) {
      return 'monorepo-apps-api';
    }

    // Check for standalone server directory
    if (structure.hasServer) {
      return 'standalone-server';
    }

    // Check for Next.js (uses pages or app dir)
    if (structure.hasNextConfig && (structure.hasPagesDir || structure.hasAppDir)) {
      return 'colocated';
    }

    // Check for Vite/React or Vue/Svelte
    if (structure.hasViteConfig && structure.hasSrcDir) {
      return 'colocated';
    }

    // Check for existing src directory with backend patterns
    if (structure.hasSrcDir) {
      // If there's already a server file or routes, might be conflict
      return 'colocated';
    }

    return 'colocated';
  }

  private getRecommendedLocation(mode: IntegrationMode, projectPath: string): string {
    switch (mode) {
      case 'standalone-server':
        return path.join(projectPath, 'server');
      case 'monorepo-apps-api':
        return path.join(projectPath, 'apps', 'api');
      case 'colocated':
        return path.join(projectPath, 'src', 'api');
      case 'external-backend':
        return 'external';
    }
  }

  private findConflicts(
    structure: IntegrationAnalysis['existingStructure'],
    mode: IntegrationMode,
    projectPath: string
  ): string[] {
    const conflicts: string[] = [];

    if (mode === 'standalone-server' && structure.hasServer) {
      conflicts.push('Server directory already exists - will merge with existing');
    }

    if (mode === 'monorepo-apps-api' && structure.hasAppsDir) {
      if (fs.existsSync(path.join(projectPath, 'apps', 'api'))) {
        conflicts.push('apps/api already exists - will merge with existing');
      }
    }

    // Check for existing api routes in Next.js
    if (structure.hasPagesDir && fs.existsSync(path.join(projectPath, 'pages', 'api'))) {
      conflicts.push('pages/api already exists - may conflict with new API routes');
    }

    if (structure.hasAppDir && fs.existsSync(path.join(projectPath, 'app', 'api'))) {
      conflicts.push('app/api already exists - may conflict with new API routes');
    }

    return conflicts;
  }

  private assessRisks(
    structure: IntegrationAnalysis['existingStructure'],
    mode: IntegrationMode,
    conflicts: string[]
  ): Array<{ level: 'low' | 'medium' | 'high'; description: string }> {
    const risks: Array<{ level: 'low' | 'medium' | 'high'; description: string }> = [];

    if (conflicts.length > 0) {
      risks.push({
        level: 'medium',
        description: 'Existing files may be overwritten or merged',
      });
    }

    if (!structure.hasSrcDir && !structure.hasAppsDir) {
      risks.push({
        level: 'low',
        description: 'No src directory - will be created',
      });
    }

    if (!structure.hasLib && !structure.hasComponents) {
      risks.push({
        level: 'low',
        description: 'No lib/components directory - will be created',
      });
    }

    if (mode === 'external-backend') {
      risks.push({
        level: 'high',
        description: 'External backend requires separate deployment and CORS configuration',
      });
    }

    return risks;
  }

  private getRiskMitigation(risk: { level: string; description: string }): string {
    switch (risk.level) {
      case 'high':
        return 'Review configuration carefully and test thoroughly after integration';
      case 'medium':
        return 'Backups of existing files will be created before modifications';
      case 'low':
        return 'Standard integration pattern - minimal risk';
      default:
        return 'No mitigation needed';
    }
  }

  private planStandaloneServer(
    projectPath: string,
    plan: IntegrationPlan,
    options: any
  ): void {
    const serverPath = path.join(projectPath, 'server');
    this.ensureDirectory(serverPath);

    plan.filesToCreate.push({
      path: path.join(serverPath, 'package.json'),
      description: 'Server package configuration',
      content: this.getServerPackageJson(options),
      overwriteRisk: 'medium',
    });

    plan.filesToCreate.push({
      path: path.join(serverPath, 'src', 'index.ts'),
      description: 'Server entry point',
      content: this.getServerIndex(options),
      overwriteRisk: 'none',
    });

    plan.filesToCreate.push({
      path: path.join(serverPath, 'src', 'routes', 'health.ts'),
      description: 'Health check routes',
      content: this.getServerHealthRoutes(),
      overwriteRisk: 'none',
    });

    plan.dependenciesToInstall.push(
      { name: 'express', reason: 'Web framework' },
      { name: 'cors', reason: 'Cross-origin resource sharing' },
      { name: 'dotenv', reason: 'Environment variable loading' },
      { name: 'tsx', reason: 'TypeScript execution', dev: true }
    );

    plan.scriptsToAdd.push(
      { name: 'dev:server', command: 'cd server && npm run dev', reason: 'Run API server in development' },
      { name: 'build:server', command: 'cd server && npm run build', reason: 'Build API server' },
      { name: 'start:server', command: 'cd server && npm start', reason: 'Start API server in production' }
    );
  }

  private planMonorepoAppsApi(
    projectPath: string,
    plan: IntegrationPlan,
    options: any
  ): void {
    const apiPath = path.join(projectPath, 'apps', 'api');
    this.ensureDirectory(apiPath);

    plan.filesToCreate.push({
      path: path.join(apiPath, 'package.json'),
      description: 'API app package configuration',
      content: this.getAppsApiPackageJson(options),
      overwriteRisk: 'medium',
    });

    plan.dependenciesToInstall.push(
      { name: 'express', reason: 'Web framework' },
      { name: 'cors', reason: 'Cross-origin resource sharing' },
      { name: 'dotenv', reason: 'Environment variable loading' }
    );
  }

  private planColocated(
    projectPath: string,
    plan: IntegrationPlan,
    options: any
  ): void {
    const apiPath = path.join(projectPath, 'src', 'api');
    this.ensureDirectory(apiPath);

    plan.filesToCreate.push({
      path: path.join(apiPath, 'index.ts'),
      description: 'Colocated API entry point',
      content: this.getColocatedIndex(options),
      overwriteRisk: 'none',
    });

    plan.filesToCreate.push({
      path: path.join(apiPath, 'routes.ts'),
      description: 'API routes',
      content: this.getColocatedRoutes(options),
      overwriteRisk: 'none',
    });

    plan.filesToCreate.push({
      path: path.join(apiPath, 'types.ts'),
      description: 'API type definitions',
      content: this.getApiTypes(),
      overwriteRisk: 'none',
    });

    plan.dependenciesToInstall.push(
      { name: 'express', reason: 'Web framework for API' },
      { name: 'cors', reason: 'Cross-origin resource sharing' },
      { name: 'dotenv', reason: 'Environment variable loading' }
    );
  }

  private planExternalBackend(
    projectPath: string,
    plan: IntegrationPlan,
    options: any
  ): void {
    plan.filesToCreate.push({
      path: path.join(projectPath, '.env.local'),
      description: 'External API configuration',
      content: this.getExternalEnvTemplate(),
      overwriteRisk: 'low',
    });

    plan.risks.push({
      level: 'high',
      description: 'External backend must be running separately',
      mitigation: 'Ensure external API is accessible and CORS is configured',
    });
  }

  private addFrontendHelpers(
    projectPath: string,
    plan: IntegrationPlan,
    analysis: IntegrationAnalysis,
    options: any
  ): void {
    if (options.includeApiClient !== false) {
      const libPath = path.join(projectPath, 'src', 'lib');
      this.ensureDirectory(libPath);

      plan.filesToCreate.push({
        path: path.join(libPath, 'api-client.ts'),
        description: 'Base API client with fetch wrapper',
        content: this.getApiClient(options),
        overwriteRisk: 'low',
      });
    }

    if (options.includeEnvExamples !== false) {
      plan.filesToCreate.push({
        path: path.join(projectPath, '.env.example'),
        description: 'Environment variable examples',
        content: this.getEnvExamples(analysis),
        overwriteRisk: 'low',
      });
    }

    if (options.includeErrorBoundary && analysis.detectedFrameworks.includes('react')) {
      const componentsPath = path.join(projectPath, 'src', 'components');
      this.ensureDirectory(componentsPath);

      plan.filesToCreate.push({
        path: path.join(componentsPath, 'ApiErrorBoundary.tsx'),
        description: 'React error boundary for API errors',
        content: this.getErrorBoundary(),
        overwriteRisk: 'none',
      });
    }
  }

  private generateRollbackNotes(plan: IntegrationPlan): string[] {
    const notes: string[] = [];

    if (plan.filesToCreate.length > 0) {
      notes.push(`Delete created files: ${plan.filesToCreate.map(f => f.path).join(', ')}`);
    }

    if (plan.filesToModify.length > 0) {
      notes.push(`Restore modified files from backups in .integration-backup/ directory`);
    }

    if (plan.dependenciesToInstall.length > 0) {
      notes.push(`Remove installed dependencies: ${plan.dependenciesToInstall.map(d => d.name).join(', ')}`);
    }

    return notes;
  }

  private generateRecommendedTests(
    analysis: IntegrationAnalysis,
    plan: IntegrationPlan
  ): string[] {
    const tests: string[] = [];

    tests.push('Verify project still builds: npm run build');
    tests.push('Verify type checking passes: npm run typecheck');
    tests.push('Start API and test health endpoint: GET /api/health');

    if (analysis.existingStructure.hasSrcDir || analysis.existingStructure.hasPagesDir) {
      tests.push('Verify frontend can make API call to health endpoint');
      tests.push('Test error boundary catches API failures');
    }

    tests.push('Verify CORS is configured correctly for frontend access');

    return tests;
  }

  private ensureDirectory(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private getServerPackageJson(options: any): string {
    return JSON.stringify({
      name: 'server',
      version: '1.0.0',
      type: 'module',
      scripts: {
        dev: 'tsx watch src/index.ts',
        build: 'tsc',
        start: 'node dist/index.js',
      },
      dependencies: {
        express: '^4.21.0',
        cors: '^2.8.5',
        dotenv: '^16.4.5',
      },
      devDependencies: {
        '@types/express': '^5.0.0',
        '@types/cors': '^2.8.0',
        typescript: '^5.7.0',
        tsx: '^4.19.0',
      },
    }, null, 2);
  }

  private getServerIndex(options: any): string {
    return `import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { healthRouter } from './routes/health.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));
app.use(express.json());

// Routes
app.use('/api', healthRouter);

// Health check at root
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(\`API Server running on port \${PORT}\`);
  console.log(\`Health: http://localhost:\${PORT}/health\`);
  console.log(\`API: http://localhost:\${PORT}/api/health\`);
});
`;
  }

  private getServerHealthRoutes(): string {
    return `import { Router } from 'express';

const router = Router();

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

export { router as healthRouter };
`;
  }

  private getAppsApiPackageJson(options: any): string {
    return JSON.stringify({
      name: '@my-app/api',
      version: '1.0.0',
      type: 'module',
      scripts: {
        dev: 'tsx watch src/index.ts',
        build: 'tsc',
        start: 'node dist/index.js',
      },
      dependencies: {
        express: '^4.21.0',
        cors: '^2.8.5',
        dotenv: '^16.4.5',
      },
      devDependencies: {
        typescript: '^5.7.0',
        tsx: '^4.19.0',
      },
    }, null, 2);
  }

  private getColocatedIndex(options: any): string {
    return `import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.API_PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.NEXT_PUBLIC_API_URL || '*',
  credentials: true,
}));
app.use(express.json());

// Routes
export const apiRouter = app;

export default app;

// Re-export for convenience
export { router as healthRouter } from './routes.js';
`;
  }

  private getColocatedRoutes(options: any): string {
    return `import { Router } from 'express';

const router = Router();

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

export { router };
`;
  }

  private getApiTypes(): string {
    return `export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  status: number;
}

export interface HealthResponse {
  status: 'ok' | 'error';
  timestamp: string;
  uptime?: number;
}

export interface ApiClientConfig {
  baseUrl: string;
  timeout?: number;
  headers?: Record<string, string>;
}
`;
  }

  private getApiClient(options: any): string {
    return `/**
 * API Client for connecting to the backend API
 * Provides environment-aware URL, timeout, and error normalization
 */

import type { ApiResponse, ApiClientConfig, HealthResponse } from '../api/types';

const getApiUrl = (): string => {
  // In browser context, use relative URL or NEXT_PUBLIC_API_URL
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_API_URL || '/api';
  }
  // In server context, use internal URL or API_PORT
  return process.env.API_URL || \`http://localhost:\${process.env.API_PORT || 3001}\`;
};

const defaultConfig: ApiClientConfig = {
  baseUrl: getApiUrl(),
  timeout: 10000,
};

class ApiClient {
  private baseUrl: string;
  private timeout: number;
  private headers: Record<string, string>;

  constructor(config: Partial<ApiClientConfig> = {}) {
    this.baseUrl = config.baseUrl || defaultConfig.baseUrl;
    this.timeout = config.timeout || defaultConfig.timeout;
    this.headers = {
      'Content-Type': 'application/json',
      ...config.headers,
    };
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = \`\${this.baseUrl}\${endpoint}\`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...this.headers,
          ...options.headers,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          error: data?.error || \`HTTP \${response.status}\`,
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          return {
            error: \`Request timeout after \${this.timeout}ms\`,
            status: 408,
          };
        }
        return {
          error: error.message,
          status: 0,
        };
      }

      return {
        error: 'Unknown error occurred',
        status: 0,
      };
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  // Convenience method for health check
  async checkHealth(): Promise<ApiResponse<HealthResponse>> {
    return this.get<HealthResponse>('/health');
  }
}

// Singleton instance
export const apiClient = new ApiClient();

// Named export for use in server components
export function createApiClient(config?: Partial<ApiClientConfig>): ApiClient {
  return new ApiClient(config);
}

export default apiClient;
`;
  }

  private getEnvExamples(analysis: IntegrationAnalysis): string {
    const lines = [
      '# API Configuration',
      '# Server-side API URL (used in server components)',
      `API_PORT=3001`,
      `API_URL=http://localhost:3001`,
      '',
      '# Client-side API URL (used in browser)',
      `NEXT_PUBLIC_API_URL=http://localhost:3001`,
      '',
      '# CORS',
      `CORS_ORIGIN=http://localhost:3000`,
      '',
    ];

    if (analysis.detectedFrameworks.includes('nextjs')) {
      lines.push('# Next.js specific');
      lines.push('NEXT_PUBLIC_API_URL=http://localhost:3001/api');
      lines.push('');
    }

    return lines.join('\n');
  }

  private getExternalEnvTemplate(): string {
    return `# External Backend Configuration
# Connect to a separately deployed backend

# Backend URL
API_URL=https://api.example.com
API_KEY=your-api-key-here

# Optional: Internal URL for server-side calls
INTERNAL_API_URL=http://localhost:3001
`;
  }

  private getErrorBoundary(): string {
    return `import { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ApiErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('API Error:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div role="alert">
          <h2>API Error</h2>
          <p>{this.state.error?.message || 'An error occurred while fetching data'}</p>
          <button onClick={() => this.setState({ hasError: false, error: null })}>
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ApiErrorBoundary;
`;
  }
}

export const integrationAnalyzer = new IntegrationAnalyzer();
