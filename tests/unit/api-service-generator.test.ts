import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { ApiServiceGenerator } from '../../src/core/api-service-generator.js';

describe('ApiServiceGenerator', () => {
  let generator: ApiServiceGenerator;
  let tempDir: string;

  beforeEach(() => {
    generator = new ApiServiceGenerator();
    tempDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'api-gen-test-'));
  });

  afterEach(() => {
    // Clean up
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('createService', () => {
    it('should create an express service', async () => {
      const result = await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(result.status).toBe('success');
      expect(result.data.servicePath).toContain('src');
      expect(result.data.routes).toContain('GET /health');
      expect(result.data.middlewares).toContain('request logging');
      expect(fs.existsSync(path.join(tempDir, 'package.json'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'src', 'app.ts'))).toBe(true);
    });

    it('should create a fastify service', async () => {
      const result = await generator.createService({
        projectPath: tempDir,
        template: 'fastify',
        name: 'fastify-api',
        port: 3001,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(result.status).toBe('success');
      expect(result.data.routes).toContain('GET /health');
      expect(fs.existsSync(path.join(tempDir, 'src', 'app.ts'))).toBe(true);
    });

    it('should create a hono service', async () => {
      const result = await generator.createService({
        projectPath: tempDir,
        template: 'hono',
        name: 'hono-api',
        port: 3002,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(result.status).toBe('success');
      expect(result.data.routes).toContain('GET /health');
    });

    it('should detect existing backend', async () => {
      // Create a minimal Express app first
      const srcDir = path.join(tempDir, 'src');
      fs.mkdirSync(srcDir, { recursive: true });
      fs.writeFileSync(path.join(srcDir, 'app.ts'), 'import express from "express";');

      const result = await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(result.status).toBe('error');
      expect(result.message).toContain('Backend already exists');
    });

    it('should generate OpenAPI spec when requested', async () => {
      const result = await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: true,
        apiVersion: '/api/v1',
      });

      expect(result.status).toBe('success');
      expect(fs.existsSync(path.join(tempDir, 'docs', 'openapi.json'))).toBe(true);
    });

    it('should generate package.json with correct dependencies', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      const pkg = JSON.parse(fs.readFileSync(path.join(tempDir, 'package.json'), 'utf-8'));
      expect(pkg.name).toBe('test-api');
      expect(pkg.dependencies.express).toBeDefined();
      expect(pkg.scripts.dev).toBeDefined();
    });

    it('should generate TypeScript config', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(fs.existsSync(path.join(tempDir, 'tsconfig.json'))).toBe(true);
    });

    it('should generate .gitignore', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(fs.existsSync(path.join(tempDir, '.gitignore'))).toBe(true);
      const gitignore = fs.readFileSync(path.join(tempDir, '.gitignore'), 'utf-8');
      expect(gitignore).toContain('node_modules/');
    });

    it('should generate all route files', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(fs.existsSync(path.join(tempDir, 'src', 'routes', 'health.ts'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'src', 'routes', 'v1.ts'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'src', 'routes', 'index.ts'))).toBe(true);
    });

    it('should generate controller files', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(fs.existsSync(path.join(tempDir, 'src', 'controllers', 'health.ts'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'src', 'controllers', 'status.ts'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'src', 'controllers', 'echo.ts'))).toBe(true);
    });

    it('should generate service files', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(fs.existsSync(path.join(tempDir, 'src', 'services', 'health.ts'))).toBe(true);
    });

    it('should generate schema files', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(fs.existsSync(path.join(tempDir, 'src', 'schemas', 'common.ts'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'src', 'schemas', 'echo.ts'))).toBe(true);
    });

    it('should include actions in result', async () => {
      const result = await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v1',
      });

      expect(result.actions).toBeDefined();
      expect(result.actions.length).toBeGreaterThan(0);
      expect(result.actions?.some(a => a.type === 'service:complete')).toBe(true);
    });

    it('should use custom apiVersion', async () => {
      await generator.createService({
        projectPath: tempDir,
        template: 'express',
        name: 'test-api',
        port: 3000,
        generateOpenApi: false,
        apiVersion: '/api/v2',
      });

      const routesIndex = fs.readFileSync(path.join(tempDir, 'src', 'routes', 'index.ts'), 'utf-8');
      expect(routesIndex).toContain('/api/v2');
    });
  });
});
