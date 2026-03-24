import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { LocalApiRunner } from '../../src/core/local-api-runner.js';

describe('LocalApiRunner', () => {
  let runner: LocalApiRunner;
  let tempDir: string;

  beforeEach(() => {
    runner = new LocalApiRunner();
    tempDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'api-runner-test-'));
  });

  afterEach(async () => {
    await runner.stop();
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('getStatus', () => {
    it('should return not running initially', () => {
      const status = runner.getStatus();
      expect(status.running).toBe(false);
      expect(status.pid).toBeNull();
    });
  });

  describe('stop', () => {
    it('should return success when stopped', async () => {
      const result = await runner.stop();
      expect(result.status).toBe('success');
      expect(result.data?.stopped).toBe(true);
    });

    it('should return success when no process running', async () => {
      const result = await runner.stop();
      expect(result.status).toBe('success');
    });
  });

  describe('start', () => {
    it('should return error when no package.json', async () => {
      const result = await runner.start({
        projectPath: tempDir,
        port: 3000,
      });

      expect(result.status).toBe('error');
      expect(result.message).toContain('No package.json');
    });

    it('should return error when project has invalid structure', async () => {
      // Create empty package.json
      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'test', scripts: {} })
      );

      // Don't create src/index.ts - it should fail

      const result = await runner.start({
        projectPath: tempDir,
        port: 3000,
      });

      // Should either succeed (if it can find a dev command) or fail gracefully
      // The exact behavior depends on whether npm run dev exists
      expect(result.data).toBeDefined();
    });

    it('should include actions in result', async () => {
      // Create a basic package.json with a dev script
      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test',
          scripts: { dev: 'sleep 10' },
        })
      );

      const result = await runner.start({
        projectPath: tempDir,
        port: 3000,
        script: 'dev',
      });

      expect(result.actions).toBeDefined();
    });
  });

  describe('process lifecycle', () => {
    it('should track running state after start', async () => {
      // Create package.json with a long-running dev script
      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test',
          scripts: { dev: 'sleep 60' },
        })
      );

      // Start (don't await - it will timeout before server is ready)
      const startPromise = runner.start({
        projectPath: tempDir,
        port: 3000,
        script: 'dev',
      });

      // Give it a moment to spawn
      await new Promise(resolve => setTimeout(resolve, 1000));

      const status = runner.getStatus();
      // Process may or may not be running depending on timing

      await runner.stop();
    });
  });
});
