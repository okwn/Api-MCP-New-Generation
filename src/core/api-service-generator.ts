import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger.js';
import { successResult, errorResult, StructuredResult } from './results.js';

export interface ApiServiceConfig {
  projectPath: string;
  template: 'express' | 'fastify' | 'hono';
  name: string;
  port: number;
  generateOpenApi: boolean;
  apiVersion: string;
}

export interface GeneratedService extends StructuredResult {
  data: {
    servicePath: string;
    files: Array<{ path: string; action: 'created' | 'modified' }>;
    routes: string[];
    middlewares: string[];
    endpoints: string[];
    packageJson?: Record<string, unknown>;
  };
}

export class ApiServiceGenerator {
  async createService(config: ApiServiceConfig): Promise<GeneratedService> {
    const startTime = Date.now();
    const actions: StructuredResult['actions'] = [];
    const files: Array<{ path: string; action: 'created' | 'modified' }> = [];

    logger.info('Creating API service', { config });

    actions.push({
      type: 'service:init',
      description: `Initializing ${config.template} API service`,
      timestamp: new Date().toISOString(),
    });

    // Check if backend already exists
    const hasBackend = this.detectExistingBackend(config.projectPath);
    if (hasBackend.exists) {
      actions.push({
        type: 'backend:detected',
        description: `Existing backend detected: ${hasBackend.type}`,
        timestamp: new Date().toISOString(),
      });

      return {
        ...errorResult(
          `Backend already exists at ${config.projectPath}: ${hasBackend.type}`,
          {
            data: { hasBackend, detected: true },
            actions,
          }
        ),
      } as GeneratedService;
    }

    // Create service directory structure
    const servicePath = path.join(config.projectPath, 'src');
    this.ensureDirectory(servicePath);
    files.push({ path: servicePath, action: 'created' });

    // Generate based on template
    switch (config.template) {
      case 'express':
        await this.generateExpressService(config, servicePath, files, actions);
        break;
      case 'fastify':
        await this.generateFastifyService(config, servicePath, files, actions);
        break;
      case 'hono':
        await this.generateHonoService(config, servicePath, files, actions);
        break;
    }

    // Generate common files
    await this.generateCommonFiles(config, servicePath, files, actions);

    // Generate routes
    await this.generateRoutes(config, servicePath, files, actions);

    // Generate controllers
    await this.generateControllers(config, servicePath, files, actions);

    // Generate services
    await this.generateServices(config, servicePath, files, actions);

    // Generate schemas
    await this.generateSchemas(config, servicePath, files, actions);

    // Generate config
    await this.generateConfig(config, servicePath, files, actions);

    // Generate OpenAPI if requested
    if (config.generateOpenApi) {
      await this.generateOpenApiSpec(config, servicePath, files, actions);
    }

    actions.push({
      type: 'service:complete',
      description: `API service created successfully`,
      timestamp: new Date().toISOString(),
    });

    return {
      ...successResult(
        {
          servicePath,
          files,
          routes: [
            'GET /health',
            'GET /ready',
            `GET ${config.apiVersion}/status`,
            `POST ${config.apiVersion}/echo`,
          ],
          middlewares: ['request logging', 'error handling', 'CORS', 'body parsing'],
          endpoints: [
            '/health - Health check',
            '/ready - Readiness check',
            `${config.apiVersion}/status - API status`,
            `${config.apiVersion}/echo - Echo endpoint`,
          ],
        },
        {
          message: `Created ${config.template} API service`,
          actions,
        }
      ),
    };
  }

  private detectExistingBackend(projectPath: string): { exists: boolean; type?: string } {
    const srcPath = path.join(projectPath, 'src');
    const serverFile = path.join(projectPath, 'server.ts');
    const serverJs = path.join(projectPath, 'server.js');
    const appFile = path.join(projectPath, 'app.ts');
    const indexFile = path.join(projectPath, 'index.ts');

    if (fs.existsSync(serverFile) || fs.existsSync(serverJs) ||
        fs.existsSync(appFile) || fs.existsSync(indexFile)) {
      return { exists: true, type: 'node-server' };
    }

    if (fs.existsSync(path.join(projectPath, 'pages/api')) ||
        fs.existsSync(path.join(projectPath, 'app/api'))) {
      return { exists: true, type: 'nextjs' };
    }

    if (fs.existsSync(path.join(srcPath, 'routes')) ||
        fs.existsSync(path.join(srcPath, 'app.ts'))) {
      return { exists: true, type: 'express' };
    }

    if (fs.existsSync(path.join(srcPath, 'plugins'))) {
      return { exists: true, type: 'fastify' };
    }

    return { exists: false };
  }

  private ensureDirectory(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  /**
   * Validates that a path is within the project directory.
   * Prevents path traversal attacks where files could be written outside projectPath.
   */
  private validatePath(projectPath: string, filePath: string): boolean {
    const fullPath = path.join(projectPath, filePath);
    const resolved = path.resolve(fullPath);
    const projectResolved = path.resolve(projectPath);

    // Check if resolved path is within project directory
    return resolved.startsWith(projectResolved + path.sep) || resolved === projectResolved;
  }

  private async generateExpressService(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const routesDir = path.join(servicePath, 'routes');
    const controllersDir = path.join(servicePath, 'controllers');
    const servicesDir = path.join(servicePath, 'services');
    const schemasDir = path.join(servicePath, 'schemas');
    const configDir = path.join(servicePath, 'config');
    const middlewareDir = path.join(servicePath, 'middleware');

    this.ensureDirectory(routesDir);
    this.ensureDirectory(controllersDir);
    this.ensureDirectory(servicesDir);
    this.ensureDirectory(schemasDir);
    this.ensureDirectory(configDir);
    this.ensureDirectory(middlewareDir);

    fs.writeFileSync(path.join(servicePath, 'app.ts'), this.getExpressAppTemplate(config));
    files.push({ path: 'src/app.ts', action: 'created' });

    fs.writeFileSync(path.join(servicePath, 'index.ts'), this.getExpressServerTemplate(config));
    files.push({ path: 'src/index.ts', action: 'created' });

    fs.writeFileSync(path.join(middlewareDir, 'index.ts'), this.getExpressMiddlewareTemplate());
    files.push({ path: 'src/middleware/index.ts', action: 'created' });

    actions.push({
      type: 'files:express',
      description: 'Generated Express application structure',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateFastifyService(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const routesDir = path.join(servicePath, 'routes');
    const controllersDir = path.join(servicePath, 'controllers');
    const servicesDir = path.join(servicePath, 'services');
    const schemasDir = path.join(servicePath, 'schemas');
    const configDir = path.join(servicePath, 'config');
    const pluginsDir = path.join(servicePath, 'plugins');

    this.ensureDirectory(routesDir);
    this.ensureDirectory(controllersDir);
    this.ensureDirectory(servicesDir);
    this.ensureDirectory(schemasDir);
    this.ensureDirectory(configDir);
    this.ensureDirectory(pluginsDir);

    fs.writeFileSync(path.join(servicePath, 'app.ts'), this.getFastifyAppTemplate(config));
    files.push({ path: 'src/app.ts', action: 'created' });

    fs.writeFileSync(path.join(servicePath, 'index.ts'), this.getFastifyServerTemplate(config));
    files.push({ path: 'src/index.ts', action: 'created' });

    fs.writeFileSync(path.join(pluginsDir, 'middleware.ts'), this.getFastifyMiddlewarePlugin());
    files.push({ path: 'src/plugins/middleware.ts', action: 'created' });

    actions.push({
      type: 'files:fastify',
      description: 'Generated Fastify application structure',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateHonoService(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const routesDir = path.join(servicePath, 'routes');
    const servicesDir = path.join(servicePath, 'services');
    const schemasDir = path.join(servicePath, 'schemas');
    const configDir = path.join(servicePath, 'config');
    const middlewareDir = path.join(servicePath, 'middleware');

    this.ensureDirectory(routesDir);
    this.ensureDirectory(servicesDir);
    this.ensureDirectory(schemasDir);
    this.ensureDirectory(configDir);
    this.ensureDirectory(middlewareDir);

    fs.writeFileSync(path.join(servicePath, 'index.ts'), this.getHonoAppTemplate(config));
    files.push({ path: 'src/index.ts', action: 'created' });

    fs.writeFileSync(path.join(servicePath, 'server.ts'), this.getHonoServerTemplate(config));
    files.push({ path: 'src/server.ts', action: 'created' });

    actions.push({
      type: 'files:hono',
      description: 'Generated Hono application structure',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateCommonFiles(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const packageJson = this.getPackageJson(config);
    fs.writeFileSync(
      path.join(config.projectPath, 'package.json'),
      JSON.stringify(packageJson, null, 2)
    );
    files.push({ path: 'package.json', action: 'created' });

    const tsconfig = this.getTsConfig();
    fs.writeFileSync(
      path.join(config.projectPath, 'tsconfig.json'),
      JSON.stringify(tsconfig, null, 2)
    );
    files.push({ path: 'tsconfig.json', action: 'created' });

    fs.writeFileSync(path.join(config.projectPath, '.gitignore'), this.getGitignore());
    files.push({ path: '.gitignore', action: 'created' });

    actions.push({
      type: 'files:common',
      description: 'Generated common project files',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateRoutes(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const routesDir = path.join(servicePath, 'routes');

    fs.writeFileSync(path.join(routesDir, 'health.ts'), this.getHealthRoutes(config));
    files.push({ path: 'src/routes/health.ts', action: 'created' });

    fs.writeFileSync(path.join(routesDir, 'v1.ts'), this.getApiRoutes(config));
    files.push({ path: 'src/routes/v1.ts', action: 'created' });

    fs.writeFileSync(path.join(routesDir, 'index.ts'), this.getRoutesIndex(config));
    files.push({ path: 'src/routes/index.ts', action: 'created' });

    actions.push({
      type: 'files:routes',
      description: 'Generated route handlers',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateControllers(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const controllersDir = path.join(servicePath, 'controllers');

    fs.writeFileSync(path.join(controllersDir, 'health.ts'), this.getHealthController());
    files.push({ path: 'src/controllers/health.ts', action: 'created' });

    fs.writeFileSync(path.join(controllersDir, 'status.ts'), this.getStatusController());
    files.push({ path: 'src/controllers/status.ts', action: 'created' });

    fs.writeFileSync(path.join(controllersDir, 'echo.ts'), this.getEchoController());
    files.push({ path: 'src/controllers/echo.ts', action: 'created' });

    actions.push({
      type: 'files:controllers',
      description: 'Generated controllers',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateServices(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const servicesDir = path.join(servicePath, 'services');

    fs.writeFileSync(path.join(servicesDir, 'health.ts'), this.getHealthService());
    files.push({ path: 'src/services/health.ts', action: 'created' });

    actions.push({
      type: 'files:services',
      description: 'Generated services',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateSchemas(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const schemasDir = path.join(servicePath, 'schemas');

    fs.writeFileSync(path.join(schemasDir, 'common.ts'), this.getCommonSchema());
    files.push({ path: 'src/schemas/common.ts', action: 'created' });

    fs.writeFileSync(path.join(schemasDir, 'echo.ts'), this.getEchoSchema());
    files.push({ path: 'src/schemas/echo.ts', action: 'created' });

    actions.push({
      type: 'files:schemas',
      description: 'Generated Zod schemas',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateConfig(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const configDir = path.join(servicePath, 'config');

    fs.writeFileSync(path.join(configDir, 'index.ts'), this.getEnvConfig(config));
    files.push({ path: 'src/config/index.ts', action: 'created' });

    actions.push({
      type: 'files:config',
      description: 'Generated configuration',
      timestamp: new Date().toISOString(),
    });
  }

  private async generateOpenApiSpec(
    config: ApiServiceConfig,
    servicePath: string,
    files: Array<{ path: string; action: 'created' | 'modified' }>,
    actions: StructuredResult['actions']
  ): Promise<void> {
    const openapiDir = path.join(config.projectPath, 'docs');
    this.ensureDirectory(openapiDir);

    fs.writeFileSync(
      path.join(openapiDir, 'openapi.json'),
      JSON.stringify(this.getOpenApiSpec(config), null, 2)
    );
    files.push({ path: 'docs/openapi.json', action: 'created' });

    actions.push({
      type: 'files:openapi',
      description: 'Generated OpenAPI specification',
      timestamp: new Date().toISOString(),
    });
  }

  private getPackageJson(config: ApiServiceConfig): Record<string, unknown> {
    const deps: Record<string, string> = {};
    const devDeps: Record<string, string> = {
      'typescript': '^5.7.0',
      '@types/node': '^22.0.0',
      'tsx': '^4.19.0',
      'vitest': '^2.1.0',
    };

    switch (config.template) {
      case 'express':
        deps.express = '^4.21.0';
        deps['body-parser'] = '^1.20.0';
        deps.cors = '^2.8.0';
        deps.morgan = '^1.10.0';
        break;
      case 'fastify':
        deps.fastify = '^5.0.0';
        deps['@fastify/cors'] = '^10.0.0';
        break;
      case 'hono':
        deps.hono = '^4.6.0';
        break;
    }

    return {
      name: config.name,
      version: '1.0.0',
      type: 'module',
      scripts: {
        dev: 'tsx watch src/index.ts',
        build: 'tsc',
        start: 'node dist/index.js',
        test: 'vitest',
        typecheck: 'tsc --noEmit',
      },
      dependencies: deps,
      devDependencies: devDeps,
    };
  }

  private getTsConfig(): Record<string, unknown> {
    return {
      compilerOptions: {
        target: 'ES2022',
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        lib: ['ES2022'],
        outDir: './dist',
        rootDir: './src',
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true,
        forceConsistentCasingInFileNames: true,
        resolveJsonModule: true,
        declaration: true,
        sourceMap: true,
      },
      include: ['src/**/*'],
      exclude: ['node_modules', 'dist'],
    };
  }

  private getGitignore(): string {
    return `node_modules/
dist/
.env
.env.local
*.log
coverage/
.DS_Store
`;
  }

  private getExpressAppTemplate(config: ApiServiceConfig): string {
    return `import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import bodyParser from 'body-parser';
import { errorHandler } from './middleware/errorHandler.js';
import { routes } from './routes/index.js';

export function createApp() {
  const app = express();

  // Middleware
  app.use(morgan('combined'));
  app.use(cors());
  app.use(bodyParser.json());
  app.use(bodyParser.urlencoded({ extended: true }));

  // Routes
  app.use(routes);

  // Error handling
  app.use(errorHandler);

  return app;
}
`;
  }

  private getExpressServerTemplate(config: ApiServiceConfig): string {
    return `import { createApp } from './app.js';
import { config } from './config/index.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(\`Server running on port \${config.port}\`);
  console.log(\`Health: http://localhost:\${config.port}/health\`);
  console.log(\`Ready: http://localhost:\${config.port}/ready\`);
  console.log(\`API: http://localhost:\${config.port}${config.apiVersion}/status\`);
});
`;
  }

  private getExpressMiddlewareTemplate(): string {
    return `import { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error('Error:', err.message);

  res.status(500).json({
    error: {
      message: err.message || 'Internal server error',
      timestamp: new Date().toISOString(),
    },
  });
}
`;
  }

  private getFastifyAppTemplate(config: ApiServiceConfig): string {
    return `import Fastify from 'fastify';
import cors from '@fastify/cors';
import { routes } from './routes/index.js';

export function createApp() {
  const app = Fastify({ logger: true });

  // Register plugins
  app.register(cors);

  // Register routes
  app.register(routes, { prefix: '/' });

  return app;
}
`;
  }

  private getFastifyServerTemplate(config: ApiServiceConfig): string {
    return `import { createApp } from './app.js';
import { config } from './config/index.js';

const app = createApp();

app.listen({ port: config.port }, (err, address) => {
  if (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
  console.log(\`Server running on \${address}\`);
  console.log(\`Health: \${address}/health\`);
  console.log(\`API: \${address}${config.apiVersion}/status\`);
});
`;
  }

  private getFastifyMiddlewarePlugin(): string {
    return `import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

export async function middlewarePlugin(app: FastifyInstance) {
  app.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    console.log(\`[\${new Date().toISOString()}] \${request.method} \${request.url}\`);
  });

  app.addHook('onError', async (request: FastifyRequest, reply: FastifyReply, error: Error) => {
    console.error('Error:', error.message);
  });
}
`;
  }

  private getHonoAppTemplate(config: ApiServiceConfig): string {
    return `import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { routes } from './routes/index.js';

export function createApp() {
  const app = new Hono();

  // Middleware
  app.use('*', cors());
  app.use('*', logger());

  // Routes
  app.route('/', routes);

  return app;
}
`;
  }

  private getHonoServerTemplate(config: ApiServiceConfig): string {
    return `import { serve } from '@hono/node-server';
import { createApp } from './index.js';
import { config } from './config/index.js';

const app = createApp();

serve({
  fetch: app.fetch,
  port: config.port,
}, (info) => {
  console.log(\`Server running on port \${info.port}\`);
  console.log(\`Health: http://localhost:\${info.port}/health\`);
  console.log(\`API: http://localhost:\${info.port}${config.apiVersion}/status\`);
});
`;
  }

  private getHealthRoutes(config: ApiServiceConfig): string {
    return `import { Router } from 'express';
import { getHealth, getReady } from '../controllers/health.js';

const router = Router();

router.get('/health', getHealth);
router.get('/ready', getReady);

export default router;
`;
  }

  private getApiRoutes(config: ApiServiceConfig): string {
    return `import { Router } from 'express';
import { getStatus } from '../controllers/status.js';
import { postEcho } from '../controllers/echo.js';

const router = Router();

router.get('/status', getStatus);
router.post('/echo', postEcho);

export default router;
`;
  }

  private getRoutesIndex(config: ApiServiceConfig): string {
    return `import { Router } from 'express';
import healthRoutes from './health.js';
import apiRoutes from './v1.js';

const router = Router();

router.use('/', healthRoutes);
router.use('${config.apiVersion}', apiRoutes);

export { router as routes };
`;
  }

  private getHealthController(): string {
    return `import { Request, Response } from 'express';
import { healthService } from '../services/health.js';

export async function getHealth(req: Request, res: Response) {
  const health = healthService.check();
  res.status(health.status === 'ok' ? 200 : 503).json(health);
}

export async function getReady(req: Request, res: Response) {
  const ready = await healthService.isReady();
  res.status(ready ? 200 : 503).json({ ready });
}
`;
  }

  private getStatusController(): string {
    return `import { Request, Response } from 'express';

export async function getStatus(req: Request, res: Response) {
  res.json({
    status: 'operational',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
}
`;
  }

  private getEchoController(): string {
    return `import { Request, Response } from 'express';
import { echoSchema } from '../schemas/echo.js';

export async function postEcho(req: Request, res: Response) {
  const result = echoSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: 'Invalid request body',
      details: result.error.issues,
    });
    return;
  }

  res.json({
    echo: result.data,
    timestamp: new Date().toISOString(),
  });
}
`;
  }

  private getHealthService(): string {
    return `interface HealthStatus {
  status: 'ok' | 'error';
  timestamp: string;
  checks: {
    memory: boolean;
    uptime: boolean;
  };
}

class HealthService {
  private startTime = Date.now();

  check(): HealthStatus {
    const memoryUsage = process.memoryUsage();
    const heapUsed = memoryUsage.heapUsed / 1024 / 1024;

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      checks: {
        memory: heapUsed < 500,
        uptime: true,
      },
    };
  }

  async isReady(): Promise<boolean> {
    return true;
  }
}

export const healthService = new HealthService();
`;
  }

  private getCommonSchema(): string {
    return `import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20),
});

export const idParamSchema = z.object({
  id: z.string().uuid(),
});
`;
  }

  private getEchoSchema(): string {
    return `import { z } from 'zod';

export const echoSchema = z.object({
  message: z.string().optional(),
  data: z.record(z.unknown()).optional(),
  count: z.number().int().optional(),
});

export type EchoInput = z.infer<typeof echoSchema>;
`;
  }

  private getEnvConfig(config: ApiServiceConfig): string {
    return `import 'dotenv/config';

// Validate CORS origin at startup - reject wildcards in production
function validateCorsOrigin(origin: string | undefined): string {
  if (!origin) return '*';
  if (process.env.NODE_ENV === 'production' && origin === '*') {
    throw new Error('CORS_ORIGIN cannot be "*" in production. Specify exact origins.');
  }
  return origin;
}

export const config = {
  port: parseInt(process.env.PORT || '${config.port}', 10),
  env: process.env.NODE_ENV || 'development',
  apiVersion: '${config.apiVersion}',
  corsOrigin: validateCorsOrigin(process.env.CORS_ORIGIN),
};
`;
  }

  private getOpenApiSpec(config: ApiServiceConfig): Record<string, unknown> {
    return {
      openapi: '3.0.0',
      info: {
        title: config.name,
        version: '1.0.0',
        description: 'API service generated by api-mcp-new-generation',
      },
      servers: [
        { url: `http://localhost:${config.port}`, description: 'Local server' },
      ],
      paths: {
        '/health': {
          get: {
            summary: 'Health check',
            responses: {
              '200': { description: 'Service is healthy' },
              '503': { description: 'Service is unhealthy' },
            },
          },
        },
        '/ready': {
          get: {
            summary: 'Readiness check',
            responses: {
              '200': { description: 'Service is ready' },
              '503': { description: 'Service is not ready' },
            },
          },
        },
        [`${config.apiVersion}/status`]: {
          get: {
            summary: 'API status',
            responses: {
              '200': {
                description: 'API is operational',
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        status: { type: 'string' },
                        version: { type: 'string' },
                        timestamp: { type: 'string' },
                        uptime: { type: 'number' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        [`${config.apiVersion}/echo`]: {
          post: {
            summary: 'Echo endpoint',
            requestBody: {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/EchoInput' },
                },
              },
            },
            responses: {
              '200': { description: 'Echo response' },
              '400': { description: 'Invalid request' },
            },
          },
        },
      },
      components: {
        schemas: {
          EchoInput: {
            type: 'object',
            properties: {
              message: { type: 'string' },
              data: { type: 'object' },
              count: { type: 'number' },
            },
          },
        },
      },
    };
  }
}
