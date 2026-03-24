import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { logger } from './logger.js';

export interface ValidationCheck {
  name: string;
  passed: boolean;
  message: string;
  severity: 'critical' | 'warning' | 'info';
  duration?: number;
}

export interface AdapterValidation {
  name: string;
  registered: boolean;
  healthy: boolean;
  error?: string;
}

export interface HealthValidationResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  checks: {
    requiredEnvVars: ValidationCheck[];
    tempWorkspace: ValidationCheck[];
    nodeCompatibility: ValidationCheck[];
    adapterRegistration: ValidationCheck[];
  };
  adapters: AdapterValidation[];
  uptime: number;
  warnings: string[];
}

export interface DiagnosticsResult {
  status: 'ok' | 'warning' | 'error';
  timestamp: string;
  loadedTools: Array<{
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
  }>;
  loadedPrompts: Array<{
    name: string;
    description: string;
    arguments: Array<{ name: string; description: string; required?: boolean }>;
  }>;
  loadedResources: Array<{
    uri: string;
    name: string;
    description: string;
    mimeType?: string;
  }>;
  loadedResourceTemplates: Array<{
    uriTemplate: string;
    name: string;
    description: string;
    mimeType?: string;
  }>;
  missingOptionalIntegrations: Array<{
    name: string;
    reason: string;
    suggestion: string;
  }>;
  serverMetrics: {
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    platform: string;
  };
}

const MIN_NODE_VERSION = 20;

export class HealthValidator {
  private startTime: number;

  constructor() {
    this.startTime = Date.now();
  }

  async validate(): Promise<HealthValidationResult> {
    const checks = {
      requiredEnvVars: this.checkRequiredEnvVars(),
      tempWorkspace: this.checkTempWorkspace(),
      nodeCompatibility: this.checkNodeCompatibility(),
      adapterRegistration: await this.checkAdapterRegistration(),
    };

    const criticalFailed = checks.requiredEnvVars.some(c => c.severity === 'critical' && !c.passed);
    const warnings = this.collectWarnings(checks);

    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    if (criticalFailed) status = 'unhealthy';
    else if (warnings.length > 0) status = 'degraded';

    return {
      status,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      checks,
      adapters: this.getAdapterValidations(),
      uptime: Date.now() - this.startTime,
      warnings,
    };
  }

  private checkRequiredEnvVars(): ValidationCheck[] {
    const required = [
      { name: 'MCP_SERVER_NAME', fallback: 'api-mcp-new-generation' },
      { name: 'MCP_SERVER_HOST', fallback: 'localhost' },
    ];

    const optional = [
      { name: 'EXTERNAL_API_TOKEN', fallback: undefined },
      { name: 'EXTERNAL_SERVICE_URL', fallback: undefined },
    ];

    const checks: ValidationCheck[] = [];

    for (const env of required) {
      const value = process.env[env.name];
      const passed = !!value || !!env.fallback;
      checks.push({
        name: env.name,
        passed,
        message: passed
          ? `Set: ${value || env.fallback} (using fallback)`
          : `Missing required environment variable`,
        severity: passed ? 'info' : 'critical',
      });
    }

    for (const env of optional) {
      const value = process.env[env.name];
      checks.push({
        name: env.name,
        passed: true,
        message: value ? `Set: ${value.substring(0, 8)}...` : 'Not configured (optional)',
        severity: 'info',
      });
    }

    return checks;
  }

  private checkTempWorkspace(): ValidationCheck {
    const tempDir = os.tmpdir();
    const startTime = Date.now();

    try {
      const testFile = path.join(tempDir, `mcp-health-check-${Date.now()}`);
      fs.writeFileSync(testFile, 'health-check');
      fs.unlinkSync(testFile);

      const isWritable = fs.accessSync(tempDir, fs.constants.W_OK) === undefined;

      return {
        name: 'temp-workspace',
        passed: isWritable,
        message: isWritable
          ? `Temp directory writable: ${tempDir}`
          : `Temp directory not writable: ${tempDir}`,
        severity: isWritable ? 'info' : 'critical',
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        name: 'temp-workspace',
        passed: false,
        message: `Temp directory error: ${(error as Error).message}`,
        severity: 'critical',
        duration: Date.now() - startTime,
      };
    }
  }

  private checkNodeCompatibility(): ValidationCheck {
    const majorVersion = parseInt(process.version.slice(1).split('.')[0], 10);
    const passed = majorVersion >= MIN_NODE_VERSION;

    return {
      name: 'node-compatibility',
      passed,
      message: passed
        ? `Node.js ${process.version} (meets minimum requirement of v${MIN_NODE_VERSION})`
        : `Node.js ${process.version} does not meet minimum requirement of v${MIN_NODE_VERSION}`,
      severity: passed ? 'info' : 'critical',
    };
  }

  private async checkAdapterRegistration(): Promise<ValidationCheck[]> {
    // This will be populated when adapters register themselves
    return [{
      name: 'adapter-registration',
      passed: true,
      message: 'Adapter registration check pending initialization',
      severity: 'info',
    }];
  }

  private getAdapterValidations(): AdapterValidation[] {
    // Placeholder - will be populated from adapter registry
    return [];
  }

  private collectWarnings(checks: HealthValidationResult['checks']): string[] {
    const warnings: string[] = [];

    for (const check of Object.values(checks)) {
      for (const c of check) {
        if (!c.passed && c.severity === 'warning') {
          warnings.push(`${c.name}: ${c.message}`);
        }
      }
    }

    return warnings;
  }

  async getDiagnostics(
    registryManager: {
      getToolContracts: () => Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>;
      getPromptContracts: () => Array<{ name: string; description: string; arguments: Array<{ name: string; description: string; required?: boolean }> }>;
      getResourceContracts: () => Array<{ uri: string; name: string; description: string; mimeType?: string }>;
      getResourceTemplateContracts: () => Array<{ uriTemplate: string; name: string; description: string; mimeType?: string }>;
    }
  ): Promise<DiagnosticsResult> {
    const tools = registryManager.getToolContracts();
    const prompts = registryManager.getPromptContracts();
    const resources = registryManager.getResourceContracts();
    const resourceTemplates = registryManager.getResourceTemplateContracts();

    const missingIntegrations = this.detectMissingIntegrations();

    return {
      status: missingIntegrations.length > 0 ? 'warning' : 'ok',
      timestamp: new Date().toISOString(),
      loadedTools: tools,
      loadedPrompts: prompts,
      loadedResources: resources,
      loadedResourceTemplates: resourceTemplates,
      missingOptionalIntegrations: missingIntegrations,
      serverMetrics: {
        uptime: Date.now() - this.startTime,
        memoryUsage: process.memoryUsage(),
        platform: process.platform,
      },
    };
  }

  private detectMissingIntegrations(): DiagnosticsResult['missingOptionalIntegrations'] {
    const missing: DiagnosticsResult['missingOptionalIntegrations'] = [];

    // Check for optional external service configurations
    if (!process.env.EXTERNAL_API_TOKEN) {
      missing.push({
        name: 'external-api-token',
        reason: 'No external API token configured',
        suggestion: 'Set EXTERNAL_API_TOKEN if connecting to external APIs',
      });
    }

    if (!process.env.EXTERNAL_SERVICE_URL) {
      missing.push({
        name: 'external-service-url',
        reason: 'No external service URL configured',
        suggestion: 'Set EXTERNAL_SERVICE_URL for external service connectivity',
      });
    }

    return missing;
  }
}

export const healthValidator = new HealthValidator();
