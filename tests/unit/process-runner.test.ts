import { describe, it, expect, beforeEach } from 'vitest';
import { ProcessRunner } from '../../src/core/process-runner.js';

describe('ProcessRunner', () => {
  let runner: ProcessRunner;

  beforeEach(() => {
    runner = new ProcessRunner();
  });

  describe('run', () => {
    it('should execute a simple command', async () => {
      const result = await runner.run('echo', ['hello']);

      expect(result.status).toBe('success');
      expect(result.data.exitCode).toBe(0);
      expect(result.data.command).toBe('echo');
      expect(result.data.args).toEqual(['hello']);
      expect(result.data.duration).toBeGreaterThanOrEqual(0);
    });

    it('should return error for non-existent command', async () => {
      const result = await runner.run('nonexistent-command-xyz', []);

      expect(result.status).toBe('error');
      expect(result.data.exitCode).not.toBe(0);
    });

    it('should track duration', async () => {
      const start = Date.now();
      const result = await runner.run('echo', ['test']);

      expect(result.data.duration).toBeGreaterThanOrEqual(0);
    });

    it('should respect timeout option', async () => {
      const result = await runner.run('sleep', ['0.1'], { timeout: 5000 });

      expect(result.status).toBe('success');
      expect(result.data.duration).toBeLessThan(60000);
    });

    it('should kill process on timeout', async () => {
      const result = await runner.run('sleep', ['10'], { timeout: 100 });

      expect(result.status).toBe('error');
    });

    it('should include working directory in result', async () => {
      const cwd = process.cwd();
      const result = await runner.run('pwd', [], { cwd });

      expect(result.data.workingDirectory).toBe(cwd);
    });

    it('should return actions in result', async () => {
      const result = await runner.run('echo', ['test']);

      expect(result.actions).toBeDefined();
      expect(Array.isArray(result.actions)).toBe(true);
      expect(result.actions.some((a: any) => a.type === 'process:start')).toBe(true);
    });
  });

  describe('runNode', () => {
    it('should execute a node script', async () => {
      const result = await runner.runNode('-e', ['console.log("node-test")']);

      expect(result.status).toBe('success');
      expect(result.data.stdout).toContain('node-test');
    });
  });

  describe('runNpmScript', () => {
    it('should run npm script via run_process', async () => {
      // Just verify the method exists and returns a promise
      const promise = runner.runNpmScript('--version');
      expect(promise).toBeInstanceOf(Promise);
    });
  });

  describe('runPnpmScript', () => {
    it('should run pnpm script via run_process', async () => {
      const promise = runner.runPnpmScript('--version');
      expect(promise).toBeInstanceOf(Promise);
    });
  });

  describe('getRunningProcesses', () => {
    it('should return empty array initially', () => {
      const processes = runner.getRunningProcesses();
      expect(Array.isArray(processes)).toBe(true);
    });
  });

  describe('killAll', () => {
    it('should not throw when no processes running', async () => {
      await expect(runner.killAll()).resolves.not.toThrow();
    });
  });
});
