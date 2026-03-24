import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { IntegrationAnalyzer } from '../../src/core/integration-analyzer.js';

describe('IntegrationAnalyzer', () => {
  let analyzer: IntegrationAnalyzer;
  let tempDir: string;

  beforeEach(() => {
    analyzer = new IntegrationAnalyzer();
    tempDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'integration-test-'));
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('analyze', () => {
    it('should analyze empty directory as colocated', async () => {
      const result = await analyzer.analyze(tempDir);

      expect(result.mode).toBe('colocated');
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.recommendedLocation).toContain('src');
    });

    it('should detect Next.js project', async () => {
      const pkg = {
        name: 'next-app',
        dependencies: {
          next: '^14.0.0',
          react: '^18.0.0',
        },
        scripts: { dev: 'next dev' },
      };

      fs.mkdirSync(path.join(tempDir, 'pages'), { recursive: true });
      fs.mkdirSync(path.join(tempDir, 'app'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'package.json'), JSON.stringify(pkg));
      fs.writeFileSync(path.join(tempDir, 'next.config.js'), 'module.exports = {}');

      const result = await analyzer.analyze(tempDir);

      expect(result.detectedFrameworks).toContain('nextjs');
      expect(result.existingStructure.hasPagesDir).toBe(true);
      expect(result.existingStructure.hasAppDir).toBe(true);
    });

    it('should detect Vite project', async () => {
      const pkg = {
        name: 'vite-app',
        dependencies: { react: '^18.0.0' },
        devDependencies: { vite: '^5.0.0' },
      };

      fs.mkdirSync(path.join(tempDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'package.json'), JSON.stringify(pkg));
      fs.writeFileSync(path.join(tempDir, 'vite.config.ts'), 'import { defineConfig } from "vite"');

      const result = await analyzer.analyze(tempDir);

      expect(result.detectedFrameworks).toContain('vite');
      expect(result.existingStructure.hasViteConfig).toBe(true);
    });

    it('should detect monorepo apps/api pattern', async () => {
      const pkg = {
        name: 'monorepo',
        workspaces: ['apps/*'],
      };

      fs.mkdirSync(path.join(tempDir, 'apps', 'api'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'package.json'), JSON.stringify(pkg));

      const result = await analyzer.analyze(tempDir);

      expect(result.mode).toBe('monorepo-apps-api');
      expect(result.recommendedLocation).toContain('apps/api');
    });

    it('should detect standalone server', async () => {
      fs.mkdirSync(path.join(tempDir, 'server'), { recursive: true });

      const result = await analyzer.analyze(tempDir);

      expect(result.mode).toBe('standalone-server');
      expect(result.recommendedLocation).toContain('server');
    });

    it('should identify conflicts when pages/api exists', async () => {
      const pkg = { name: 'next-app', dependencies: {} };

      fs.mkdirSync(path.join(tempDir, 'pages', 'api'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'package.json'), JSON.stringify(pkg));

      const result = await analyzer.analyze(tempDir);

      expect(result.conflicts.some(c => c.includes('pages/api'))).toBe(true);
    });

    it('should assess risks', async () => {
      const result = await analyzer.analyze(tempDir);

      expect(result.risks).toBeDefined();
      expect(Array.isArray(result.risks)).toBe(true);
    });

    it('should detect package manager', async () => {
      fs.writeFileSync(path.join(tempDir, 'package.json'), JSON.stringify({ name: 'test' }));
      fs.writeFileSync(path.join(tempDir, 'pnpm-lock.yaml'), '# pnpm');

      const result = await analyzer.analyze(tempDir);

      expect(result.packageManager).toBe('pnpm');
    });

    it('should detect npm as fallback', async () => {
      fs.writeFileSync(path.join(tempDir, 'package.json'), JSON.stringify({ name: 'test' }));

      const result = await analyzer.analyze(tempDir);

      expect(result.packageManager).toBe('npm');
    });
  });

  describe('generatePlan', () => {
    it('should generate plan with files to create', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis);

      expect(plan.filesToCreate).toBeDefined();
      expect(Array.isArray(plan.filesToCreate)).toBe(true);
    });

    it('should generate plan with dependencies', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis);

      expect(plan.dependenciesToInstall.length).toBeGreaterThan(0);
      expect(plan.dependenciesToInstall.some(d => d.name === 'express')).toBe(true);
    });

    it('should generate rollback notes', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis);

      expect(plan.rollbackNotes.length).toBeGreaterThan(0);
    });

    it('should generate next recommended tests', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis);

      expect(plan.nextRecommendedTests.length).toBeGreaterThan(0);
      expect(plan.nextRecommendedTests.some(t => t.includes('build'))).toBe(true);
    });

    it('should include api client when requested', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis, { includeApiClient: true });

      expect(plan.filesToCreate.some(f => f.path.includes('api-client'))).toBe(true);
    });

    it('should not include api client when not requested', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis, { includeApiClient: false });

      expect(plan.filesToCreate.some(f => f.path.includes('api-client'))).toBe(false);
    });

    it('should include env examples when requested', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis, { includeEnvExamples: true });

      expect(plan.filesToCreate.some(f => f.path.includes('.env'))).toBe(true);
    });

    it('should assess risks with mitigation', async () => {
      const analysis = await analyzer.analyze(tempDir);
      const plan = analyzer.generatePlan(tempDir, analysis);

      expect(plan.risks.length).toBeGreaterThan(0);
      for (const risk of plan.risks) {
        expect(risk.level).toMatch(/low|medium|high/);
        expect(risk.mitigation).toBeDefined();
      }
    });
  });
});
