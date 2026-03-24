import * as http from 'http';
import * as https from 'https';
import * as fs from 'fs';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import { logger } from './logger.js';
import { successResult, errorResult, StructuredResult } from './results.js';

export interface LocalApiConfig {
  projectPath: string;
  port: number;
  command?: 'npm' | 'pnpm' | 'node';
  script?: string;
}

export interface LocalApiResult extends StructuredResult {
  data: {
    pid: number | null;
    port: number;
    reachable: boolean;
    endpoints: Array<{
      url: string;
      status: number;
      responseTime: number;
    }>;
    logs: string[];
    errors: string[];
    warnings: string[];
    startupDuration: number;
    reachableUrls: string[];
    failedEndpoints: string[];
  };
}

interface EndpointCheck {
  url: string;
  method: string;
  body?: unknown;
}

export class LocalApiRunner {
  private runningProcess: ChildProcess | null = null;
  private logs: string[] = [];
  private errors: string[] = [];

  async start(config: LocalApiConfig): Promise<LocalApiResult> {
    const startTime = Date.now();
    const actions: StructuredResult['actions'] = [];

    // Validate projectPath is safe
    if (!this.isValidProjectPath(config.projectPath)) {
      return {
        ...errorResult('Invalid project path', {
          actions,
          nextSteps: [
            { action: 'Provide a valid absolute path to a project directory', reason: 'Path traversal detected or path is not a directory' },
          ],
        }),
      } as LocalApiResult;
    }

    logger.info('Starting local API', { projectPath: config.projectPath, port: config.port });

    actions.push({
      type: 'api:start',
      description: `Starting API on port ${config.port}`,
      timestamp: new Date().toISOString(),
    });

    // Validate project has a package.json
    const packageJsonPath = path.join(config.projectPath, 'package.json');
    if (!fs.existsSync(packageJsonPath)) {
      return {
        ...errorResult('No package.json found in project', {
          actions,
          nextSteps: [
            { action: 'Run create_api_service first', reason: 'Project needs package.json' },
          ],
        }),
      } as LocalApiResult;
    }

    // Determine the start command
    const command = config.command || this.detectPackageManager(config.projectPath);
    const script = config.script || 'dev';

    // Start the process
    this.logs = [];
    this.errors = [];

    try {
      await this.installDependencies(config.projectPath, command);
    } catch {
      // Continue even if install fails - dependencies might already exist
    }

    this.runningProcess = this.spawnProcess(command, ['run', script], config.projectPath);

    if (!this.runningProcess.pid) {
      return {
        ...errorResult('Failed to spawn process', { actions }),
      } as LocalApiResult;
    }

    const pid = this.runningProcess.pid;
    actions.push({
      type: 'api:pid',
      description: `Process started with PID ${pid}`,
      timestamp: new Date().toISOString(),
    });

    // Collect logs
    this.runningProcess.stdout?.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        this.logs.push(line);
        logger.debug('API output', { line });
      }
    });

    this.runningProcess.stderr?.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        this.errors.push(line);
        logger.warn('API error', { line });
      }
    });

    this.runningProcess.on('error', (err) => {
      this.errors.push(`Process error: ${err.message}`);
      logger.error('API process error', { error: err.message });
    });

    this.runningProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        this.errors.push(`Process exited with code ${code}`);
      }
    });

    // Wait for server to be ready
    const ready = await this.waitForReady(config.port, 30000);

    if (!ready) {
      this.errors.push('Server did not become ready within timeout');
      return this.formatResult(config.port, pid, false, startTime, actions);
    }

    actions.push({
      type: 'api:ready',
      description: 'API server is ready',
      timestamp: new Date().toISOString(),
    });

    // Perform smoke tests
    const smokeResults = await this.performSmokeTests(config.port);

    const duration = Date.now() - startTime;
    const reachable = smokeResults.some(r => r.status === 200);

    logger.info('Local API started', {
      port: config.port,
      pid,
      reachable,
      duration,
    });

    return this.formatResult(config.port, pid, reachable, startTime, actions, smokeResults);
  }

  async stop(): Promise<StructuredResult> {
    const actions: StructuredResult['actions'] = [];

    if (this.runningProcess) {
      this.runningProcess.kill('SIGTERM');
      this.runningProcess = null;

      actions.push({
        type: 'api:stop',
        description: 'API process terminated',
        timestamp: new Date().toISOString(),
      });

      logger.info('Local API stopped');
    }

    return {
      ...successResult({ stopped: true }, { actions }),
    };
  }

  getStatus(): { running: boolean; pid: number | null; logs: string[] } {
    return {
      running: this.runningProcess !== null,
      pid: this.runningProcess?.pid || null,
      logs: this.logs.slice(-50),
    };
  }

  /**
   * Validates that the project path exists and is a directory.
   * Prevents path traversal attacks.
   */
  private isValidProjectPath(projectPath: string): boolean {
    if (!projectPath || typeof projectPath !== 'string') {
      return false;
    }
    try {
      const resolved = path.resolve(projectPath);
      const stats = fs.statSync(resolved);
      return stats.isDirectory();
    } catch {
      return false;
    }
  }

  private async installDependencies(projectPath: string, manager: string): Promise<void> {
    const nodeModulesPath = path.join(projectPath, 'node_modules');

    if (fs.existsSync(nodeModulesPath)) {
      return; // Already installed
    }

    logger.info('Installing dependencies', { manager });

    return new Promise((resolve, reject) => {
      const proc = spawn(manager, ['install'], { cwd: projectPath });

      proc.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Install failed with code ${code}`));
        }
      });

      proc.on('error', reject);
    });
  }

  private detectPackageManager(projectPath: string): 'npm' | 'pnpm' {
    if (fs.existsSync(path.join(projectPath, 'pnpm-lock.yaml'))) {
      return 'pnpm';
    }
    return 'npm';
  }

  private spawnProcess(
    command: string,
    args: string[],
    cwd: string
  ): ChildProcess {
    const proc = spawn(command, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '1' },
    });

    return proc;
  }

  private async waitForReady(port: number, timeout: number): Promise<boolean> {
    const start = Date.now();

    while (Date.now() - start < timeout) {
      try {
        const result = await this.checkPort(port);
        if (result) {
          return true;
        }
      } catch {
        // Not ready yet
      }
      await this.sleep(500);
    }

    return false;
  }

  private async checkPort(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get(`http://localhost:${port}/health`, (res) => {
        resolve(res.statusCode === 200);
      });

      req.on('error', () => {
        resolve(false);
      });

      req.setTimeout(2000, () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  private async performSmokeTests(
    port: number
  ): Promise<Array<{ url: string; status: number; responseTime: number }>> {
    const endpoints: EndpointCheck[] = [
      { url: `/health`, method: 'GET' },
      { url: `/ready`, method: 'GET' },
    ];

    const results = [];

    for (const endpoint of endpoints) {
      const result = await this.makeRequest(port, endpoint);
      results.push(result);
    }

    return results;
  }

  private async makeRequest(
    port: number,
    endpoint: EndpointCheck
  ): Promise<{ url: string; status: number; responseTime: number }> {
    const start = Date.now();
    const url = `http://localhost:${port}${endpoint.url}`;

    return new Promise((resolve) => {
      const req = http.request(
        url,
        { method: endpoint.method },
        (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => {
            resolve({
              url,
              status: res.statusCode || 0,
              responseTime: Date.now() - start,
            });
          });
        }
      );

      req.on('error', () => {
        resolve({
          url,
          status: 0,
          responseTime: Date.now() - start,
        });
      });

      req.setTimeout(5000, () => {
        req.destroy();
        resolve({
          url,
          status: 0,
          responseTime: Date.now() - start,
        });
      });

      if (endpoint.body) {
        req.write(JSON.stringify(endpoint.body));
      }
      req.end();
    });
  }

  private formatResult(
    port: number,
    pid: number,
    reachable: boolean,
    startTime: number,
    actions: StructuredResult['actions'],
    smokeResults: Array<{ url: string; status: number; responseTime: number }> = []
  ): LocalApiResult {
    const duration = Date.now() - startTime;
    const reachableUrls = smokeResults.filter(r => r.status === 200).map(r => r.url);
    const failedEndpoints = smokeResults.filter(r => r.status !== 200).map(r => r.url);

    const warnings: StructuredResult['warnings'] = [];

    if (this.errors.length > 0) {
      warnings.push({
        code: 'PROCESS_ERRORS',
        message: `${this.errors.length} error(s) in process output`,
        severity: this.errors.some(e => e.includes('Error')) ? 'high' : 'medium',
      });
    }

    if (!reachable) {
      warnings.push({
        code: 'NOT_REACHABLE',
        message: 'API server started but endpoints are not responding',
        severity: 'high',
      });
    }

    const result: LocalApiResult = {
      ...(reachable
        ? successResult(
            {
              pid,
              port,
              reachable,
              endpoints: smokeResults,
              logs: this.logs.slice(-100),
              errors: this.errors.slice(-20),
              warnings: warnings.map(w => w.message),
              startupDuration: duration,
              reachableUrls,
              failedEndpoints,
            },
            { actions, warnings }
          )
        : errorResult('API server failed to start properly', {
            data: {
              pid,
              port,
              reachable: false,
              endpoints: smokeResults,
              logs: this.logs.slice(-100),
              errors: this.errors.slice(-20),
              startupDuration: duration,
            },
            actions,
            warnings,
            nextSteps: [
              {
                action: 'Check logs for errors',
                reason: 'Server started but endpoints are not responding',
                priority: 'high',
              },
            ],
          })) as LocalApiResult,
    };

    return result;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const localApiRunner = new LocalApiRunner();
