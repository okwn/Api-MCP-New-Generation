import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { EnvTemplateGenerator } from '../../src/core/env-template-generator.js';

describe('EnvTemplateGenerator', () => {
  let generator: EnvTemplateGenerator;
  let tempDir: string;

  beforeEach(() => {
    generator = new EnvTemplateGenerator();
    tempDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'env-gen-test-'));
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('generate', () => {
    it('should generate .env file', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      expect(result.status).toBe('success');
      expect(fs.existsSync(path.join(tempDir, '.env'))).toBe(true);
    });

    it('should generate .env.test file', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      expect(result.status).toBe('success');
      expect(fs.existsSync(path.join(tempDir, '.env.test'))).toBe(true);
    });

    it('should generate all env files when requested', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: true,
      });

      expect(result.status).toBe('success');
      expect(fs.existsSync(path.join(tempDir, '.env'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, '.env.test'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, '.env.staging'))).toBe(true);
      expect(fs.existsSync(path.join(tempDir, '.env.production'))).toBe(true);
    });

    it('should generate .env.example file', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      expect(result.status).toBe('success');
      expect(fs.existsSync(path.join(tempDir, '.env.example'))).toBe(true);
    });

    it('should include service name in comments', async () => {
      await generator.generate({
        projectPath: tempDir,
        serviceName: 'my-awesome-api',
        port: 3000,
        generateAll: false,
      });

      const envContent = fs.readFileSync(path.join(tempDir, '.env'), 'utf-8');
      expect(envContent).toContain('my-awesome-api');
    });

    it('should include port in comments', async () => {
      await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 8080,
        generateAll: false,
      });

      const envContent = fs.readFileSync(path.join(tempDir, '.env'), 'utf-8');
      expect(envContent).toContain('8080');
    });

    it('should mark required variables', async () => {
      await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      const envContent = fs.readFileSync(path.join(tempDir, '.env'), 'utf-8');
      expect(envContent).toContain('(REQUIRED)');
    });

    it('should include NODE_ENV variable', async () => {
      await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      const envContent = fs.readFileSync(path.join(tempDir, '.env'), 'utf-8');
      expect(envContent).toContain('NODE_ENV=');
    });

    it('should include PORT variable', async () => {
      await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      const envContent = fs.readFileSync(path.join(tempDir, '.env'), 'utf-8');
      expect(envContent).toContain('PORT=3000');
    });

    it('should update .gitignore if it exists', async () => {
      fs.writeFileSync(path.join(tempDir, '.gitignore'), 'node_modules/');

      await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      const gitignore = fs.readFileSync(path.join(tempDir, '.gitignore'), 'utf-8');
      expect(gitignore).toContain('.env');
    });

    it('should not duplicate .env in gitignore if already present', async () => {
      fs.writeFileSync(path.join(tempDir, '.gitignore'), '.env\nnode_modules/');

      await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      const gitignore = fs.readFileSync(path.join(tempDir, '.gitignore'), 'utf-8');
      const matches = gitignore.match(/\.env/g);
      expect(matches).toHaveLength(1);
    });

    it('should return files list in result', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      expect(result.data.files).toContain('.env');
      expect(result.data.files).toContain('.env.example');
    });

    it('should return template information in result', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: true,
      });

      expect(result.data.templates).toHaveLength(4);
      expect(result.data.templates[0].envType).toBe('local');
      expect(result.data.templates[1].envType).toBe('test');
    });

    it('should include actions in result', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      expect(result.actions).toBeDefined();
      expect(result.actions?.some(a => a.type === 'env:init')).toBe(true);
    });

    it('should include next steps in result', async () => {
      const result = await generator.generate({
        projectPath: tempDir,
        serviceName: 'test-api',
        port: 3000,
        generateAll: false,
      });

      expect(result.nextSteps).toBeDefined();
      expect(result.nextSteps?.length).toBeGreaterThan(0);
    });
  });

  describe('getTemplateVariables', () => {
    it('should return local template variables', () => {
      const vars = generator.getTemplateVariables('local');
      expect(vars).toBeDefined();
      expect(vars.length).toBeGreaterThan(0);
      expect(vars.find(v => v.name === 'PORT')).toBeDefined();
    });

    it('should return test template variables', () => {
      const vars = generator.getTemplateVariables('test');
      expect(vars).toBeDefined();
      expect(vars.find(v => v.name === 'TEST_API_KEY')).toBeDefined();
    });

    it('should return staging template variables', () => {
      const vars = generator.getTemplateVariables('staging');
      expect(vars).toBeDefined();
      expect(vars.find(v => v.name === 'API_KEY')).toBeDefined();
    });

    it('should return production template variables', () => {
      const vars = generator.getTemplateVariables('production');
      expect(vars).toBeDefined();
      expect(vars.find(v => v.name === 'RATE_LIMIT_REQUESTS')).toBeDefined();
    });

    it('should return empty array for unknown template', () => {
      const vars = generator.getTemplateVariables('unknown' as any);
      expect(vars).toEqual([]);
    });
  });

  describe('getAllTemplates', () => {
    it('should return all templates', () => {
      const templates = generator.getAllTemplates();
      expect(templates).toHaveLength(4);
      expect(templates.map(t => t.name)).toEqual(['local', 'test', 'staging', 'production']);
    });

    it('should include descriptions', () => {
      const templates = generator.getAllTemplates();
      for (const template of templates) {
        expect(template.description).toBeDefined();
        expect(template.description.length).toBeGreaterThan(0);
      }
    });

    it('should include variables for each template', () => {
      const templates = generator.getAllTemplates();
      for (const template of templates) {
        expect(template.variables).toBeDefined();
        expect(template.variables.length).toBeGreaterThan(0);
      }
    });
  });
});
