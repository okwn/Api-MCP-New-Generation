import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger.js';
import { successResult, errorResult, warningResult, StructuredResult } from './results.js';

export interface ProcessResult extends StructuredResult {
  data: {
    exitCode: number | null;
    stdout: string;
    stderr: string;
    duration: number;
    command: string;
    args: string[];
    workingDirectory: string;
  };
}

export interface ProcessOptions {
  cwd?: string;
  timeout?: number;
  env?: Record<string, string>;
  shell?: boolean;
}

const DEFAULT_TIMEOUT = 60000; // 60 seconds

export class ProcessRunner {
  private runningProcesses: Map<string, { pid: number; startTime: number }> = new Map();

  async run(
    command: string,
    args: string[] = [],
    options: ProcessOptions = {}
  ): Promise<ProcessResult> {
    const startTime = Date.now();
    const cwd = options.cwd || process.cwd();
    const timeout = options.timeout || DEFAULT_TIMEOUT;

    logger.info('Starting process', { command, args, cwd });

    const actions: StructuredResult['actions'] = [{
      type: 'process:start',
      description: `Running: ${command} ${args.join(' ')}`,
      timestamp: new Date().toISOString(),
    }];

    return new Promise((resolve) => {
      let stdout = '';
      let stderr = '';
      let killed = false;

      const proc = spawn(command, args, {
        cwd,
        env: { ...process.env, ...options.env },
        shell: options.shell || false,
      });

      const processId = `${command}-${Date.now()}`;
      this.runningProcesses.set(processId, { pid: proc.pid!, startTime });

      const timeoutHandle = setTimeout(() => {
        killed = true;
        proc.kill('SIGTERM');
        logger.warn('Process killed due to timeout', { command, timeout });
      }, timeout);

      proc.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      proc.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      proc.on('close', (exitCode) => {
        clearTimeout(timeoutHandle);
        this.runningProcesses.delete(processId);
        const duration = Date.now() - startTime;

        actions.push({
          type: 'process:exit',
          description: `Process exited with code ${exitCode} in ${duration}ms`,
          timestamp: new Date().toISOString(),
        });

        logger.info('Process completed', { command, exitCode, duration });

        resolve({
          ...(exitCode === 0 ? successResult(
            { exitCode, stdout, stderr, duration, command, args, workingDirectory: cwd },
            { actions }
          ) : errorResult(
            `Process exited with code ${exitCode}`,
            { data: { stdout, stderr, duration, command, args, workingDirectory: cwd }, actions }
          )),
        });
      });

      proc.on('error', (err) => {
        clearTimeout(timeoutHandle);
        this.runningProcesses.delete(processId);
        const duration = Date.now() - startTime;

        actions.push({
          type: 'process:error',
          description: `Process error: ${err.message}`,
          timestamp: new Date().toISOString(),
        });

        logger.error('Process error', { command, error: err.message });

        resolve({
          ...errorResult(
            `Failed to start process: ${err.message}`,
            { data: { duration, command, args, workingDirectory: cwd }, actions }
          ),
        });
      });
    });
  }

  async runNpmScript(
    scriptName: string,
    options: ProcessOptions = {}
  ): Promise<ProcessResult> {
    return this.run('npm', ['run', scriptName], options);
  }

  async runPnpmScript(
    scriptName: string,
    options: ProcessOptions = {}
  ): Promise<ProcessResult> {
    return this.run('pnpm', ['run', scriptName], options);
  }

  async runNode(
    scriptPath: string,
    args: string[] = [],
    options: ProcessOptions = {}
  ): Promise<ProcessResult> {
    const fullPath = path.resolve(options.cwd || process.cwd(), scriptPath);
    return this.run('node', [fullPath, ...args], options);
  }

  async runTest(
    framework: 'vitest' | 'jest' | 'mocha' | 'tap' = 'vitest',
    options: ProcessOptions & { watch?: boolean; coverage?: boolean; testName?: string } = {}
  ): Promise<ProcessResult> {
    const args: string[] = [];

    switch (framework) {
      case 'vitest':
        args.push('vitest');
        if (options.watch) args.push('--watch');
        if (options.coverage) args.push('--coverage');
        if (options.testName) args.push('--grep', options.testName);
        break;
      case 'jest':
        args.push('jest');
        if (options.watch) args.push('--watch');
        if (options.coverage) args.push('--coverage');
        break;
      case 'mocha':
        args.push('mocha');
        if (options.testName) args.push('--grep', options.testName);
        break;
      case 'tap':
        args.push('tap');
        if (options.coverage) args.push('--coverage');
        break;
    }

    return this.run('npx', args, options);
  }

  async detectAndRunTest(
    workspacePath: string,
    options: ProcessOptions = {}
  ): Promise<ProcessResult> {
    // Check package.json for test framework
    const packageJsonPath = path.join(workspacePath, 'package.json');
    let framework: 'vitest' | 'jest' | 'mocha' | 'tap' = 'vitest';

    if (fs.existsSync(packageJsonPath)) {
      const content = fs.readFileSync(packageJsonPath, 'utf-8');
      const pkg = JSON.parse(content);
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };

      if (deps.vitest) framework = 'vitest';
      else if (deps.jest) framework = 'jest';
      else if (deps.mocha) framework = 'mocha';
      else if (deps.tap) framework = 'tap';
    }

    return this.runTest(framework, { ...options, cwd: workspacePath });
  }

  getRunningProcesses(): Array<{ command: string; pid: number; uptime: number }> {
    return Array.from(this.runningProcesses.entries()).map(([cmd, info]) => ({
      command: cmd,
      pid: info.pid,
      uptime: Date.now() - info.startTime,
    }));
  }

  async killAll(): Promise<void> {
    for (const [, info] of this.runningProcesses) {
      try {
        process.kill(info.pid, 'SIGTERM');
      } catch {
        // Process may have already exited
      }
    }
    this.runningProcesses.clear();
  }
}

export const processRunner = new ProcessRunner();
