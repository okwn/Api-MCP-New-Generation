import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { ProjectDetector } from '../../src/core/project-detector.js';

describe('ProjectDetector', () => {
  let detector: ProjectDetector;
  let tempDir: string;

  beforeEach(() => {
    detector = new ProjectDetector();
    tempDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'mcp-test-'));
  });

  describe('detect', () => {
    it('should return error for non-existent workspace', async () => {
      const result = await detector.detect('/non/existent/path');

      expect(result.status).toBe('error');
      expect(result.data.workspace).toBe('/non/existent/path');
    });

    it('should detect Node project from package.json', async () => {
      const pkg = {
        name: 'test-project',
        version: '1.0.0',
        dependencies: {},
        devDependencies: {},
        scripts: { build: 'tsc', test: 'vitest' }
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.type).toBe('node');
      expect(result.data.analyzedFiles).toContain('package.json');
    });

    it('should detect Express project', async () => {
      const pkg = {
        name: 'express-project',
        dependencies: {
          express: '^4.18.0',
          body-parser: '^1.20.0'
        },
        scripts: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.type).toBe('express');
      expect(result.data.project.frameworks).toContain('express');
      expect(result.data.project.confidence).toBeGreaterThanOrEqual(85);
    });

    it('should detect Fastify project', async () => {
      const pkg = {
        name: 'fastify-project',
        dependencies: {
          fastify: '^4.0.0'
        },
        scripts: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.type).toBe('fastify');
      expect(result.data.project.frameworks).toContain('fastify');
    });

    it('should detect Next.js project', async () => {
      const pkg = {
        name: 'nextjs-project',
        dependencies: {
          next: '^14.0.0',
          react: '^18.0.0',
          'react-dom': '^18.0.0'
        },
        scripts: { dev: 'next dev' }
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.type).toBe('nextjs');
      expect(result.data.project.frameworks).toContain('nextjs');
    });

    it('should detect TypeScript from tsconfig.json', async () => {
      const pkg = {
        name: 'ts-project',
        dependencies: {},
        scripts: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );
      fs.writeFileSync(
        path.join(tempDir, 'tsconfig.json'),
        JSON.stringify({ compilerOptions: {} }, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.hasTypeScript).toBe(true);
      expect(result.data.analyzedFiles).toContain('tsconfig.json');
    });

    it('should detect ESLint configuration', async () => {
      const pkg = {
        name: 'linted-project',
        dependencies: {},
        scripts: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );
      fs.writeFileSync(
        path.join(tempDir, '.eslintrc.json'),
        JSON.stringify({ extends: 'eslint:recommended' })
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.hasESLint).toBe(true);
    });

    it('should detect package manager from lock files', async () => {
      const pkg = {
        name: 'pm-test-project',
        dependencies: {},
        scripts: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );
      fs.writeFileSync(
        path.join(tempDir, 'pnpm-lock.yaml'),
        '# pnpm lock file'
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.packageManager).toBe('pnpm');
    });

    it('should include scripts from package.json', async () => {
      const pkg = {
        name: 'scripts-test',
        scripts: {
          build: 'tsc',
          dev: 'tsx watch',
          test: 'vitest'
        },
        dependencies: {},
        devDependencies: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.scripts).toEqual({
        build: 'tsc',
        dev: 'tsx watch',
        test: 'vitest'
      });
    });

    it('should generate recommendations for missing features', async () => {
      const pkg = {
        name: 'bare-project',
        dependencies: {},
        scripts: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.recommendations).toBeDefined();
      expect(Array.isArray(result.data.recommendations)).toBe(true);
    });

    it('should detect entry points', async () => {
      const pkg = {
        name: 'entry-test',
        dependencies: {},
        scripts: {}
      };

      fs.mkdirSync(path.join(tempDir, 'src'), { recursive: true });
      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );
      fs.writeFileSync(
        path.join(tempDir, 'src', 'index.ts'),
        'console.log("entry");'
      );

      const result = await detector.detect(tempDir);

      expect(result.status).toBe('success');
      expect(result.data.project.entryPoints).toContain('src/index.ts');
    });

    it('should include actions in result', async () => {
      const pkg = {
        name: 'actions-test',
        dependencies: {},
        scripts: {}
      };

      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkg, null, 2)
      );

      const result = await detector.detect(tempDir);

      expect(result.actions).toBeDefined();
      expect(Array.isArray(result.actions)).toBe(true);
      expect(result.actions.length).toBeGreaterThan(0);
    });
  });
});
