/**
 * External Service Adapter Layer
 *
 * Standardized adapter interface for integrating external services into API projects.
 * Each adapter follows a consistent shape for comparison and tool generation.
 */

import { z } from 'zod';

// ============================================================================
// Adapter Category & Compatibility Types
// ============================================================================

export type AdapterCategory =
  | 'storage'
  | 'database'
  | 'auth'
  | 'payments'
  | 'messaging'
  | 'infrastructure';

export type CompatibilityLevel =
  | 'local-only'      // Works only in local development
  | 'local-staging'   // Works in local + staging environments
  | 'production-ready'; // Full production ready with all features

// ============================================================================
// Environment Variables Schema
// ============================================================================

export interface EnvVar {
  name: string;
  description: string;
  required: boolean;
  defaultValue?: string;
  example?: string;
  sensitive?: boolean;
}

export const EnvVarSchema: z.ZodType<EnvVar> = z.object({
  name: z.string(),
  description: z.string(),
  required: z.boolean(),
  defaultValue: z.string().optional(),
  example: z.string().optional(),
  sensitive: z.boolean().optional(),
});

export const EnvVarsSchema: z.ZodType<EnvVar[]> = z.array(EnvVarSchema);

// ============================================================================
// Setup & Configuration Types
// ============================================================================

export interface SetupStep {
  order: number;
  title: string;
  description: string;
  command?: string;
  verifyCommand?: string;
  estimatedTime?: string; // e.g., "5 minutes"
}

export const SetupStepSchema: z.ZodType<SetupStep> = z.object({
  order: z.number(),
  title: z.string(),
  description: z.string(),
  command: z.string().optional(),
  verifyCommand: z.string().optional(),
  estimatedTime: z.string().optional(),
});

export const SetupStepsSchema: z.ZodType<SetupStep[]> = z.array(SetupStepSchema);

// ============================================================================
// Testing Types
// ============================================================================

export interface TestStrategy {
  unitTests: string[];      // What to unit test
  integrationTests: string[]; // What to integration test
  mockStrategy: string;     // How to mock for tests
  fixtures?: string[];      // Test fixtures needed
}

export const TestStrategySchema: z.ZodType<TestStrategy> = z.object({
  unitTests: z.array(z.string()),
  integrationTests: z.array(z.string()),
  mockStrategy: z.string(),
  fixtures: z.array(z.string()).optional(),
});

// ============================================================================
// Verification Types
// ============================================================================

export interface VerificationMethod {
  type: 'health-check' | 'smoke-test' | 'connection-test' | 'manual';
  endpoint?: string;
  command?: string;
  description: string;
}

export const VerificationMethodSchema: z.ZodType<VerificationMethod> = z.object({
  type: z.enum(['health-check', 'smoke-test', 'connection-test', 'manual']),
  endpoint: z.string().optional(),
  command: z.string().optional(),
  description: z.string(),
});

// ============================================================================
// Failure Modes Types
// ============================================================================

export interface FailureMode {
  symptom: string;
  cause: string;
  solution: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export const FailureModeSchema: z.ZodType<FailureMode> = z.object({
  symptom: z.string(),
  cause: z.string(),
  solution: z.string(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
});

export const FailureModesSchema: z.ZodType<FailureMode[]> = z.array(FailureModeSchema);

// ============================================================================
// Local Development Caveats
// ============================================================================

export interface LocalCaveats {
  limitations: string[];
  requiredServices: string[];
  dockerComposeExample?: string;
  emulationOptions?: string[];
}

export const LocalCaveatsSchema: z.ZodType<LocalCaveats> = z.object({
  limitations: z.array(z.string()),
  requiredServices: z.array(z.string()),
  dockerComposeExample: z.string().optional(),
  emulationOptions: z.array(z.string()).optional(),
});

// ============================================================================
// Production Caveats
// ============================================================================

export interface ProductionCaveats {
  requirements: string[];
  monitoring: string[];
  scalingConsiderations: string[];
  securityConsiderations: string[];
  backupStrategy?: string;
}

export const ProductionCaveatsSchema: z.ZodType<ProductionCaveats> = z.object({
  requirements: z.array(z.string()),
  monitoring: z.array(z.string()),
  scalingConsiderations: z.array(z.string()),
  securityConsiderations: z.array(z.string()),
  backupStrategy: z.string().optional(),
});

// ============================================================================
// Service Info (for catalog)
// ============================================================================

export interface ServiceInfo {
  name: string;
  description: string;
  useCases: string[];
  whenToPrefer: string[];
  website?: string;
  documentationUrl?: string;
}

export const ServiceInfoSchema: z.ZodType<ServiceInfo> = z.object({
  name: z.string(),
  description: z.string(),
  useCases: z.array(z.string()),
  whenToPrefer: z.array(z.string()),
  website: z.string().optional(),
  documentationUrl: z.string().optional(),
});

// ============================================================================
// Main Adapter Interface
// ============================================================================

export interface ExternalAdapter {
  // Identity
  id: string;                          // Unique identifier (e.g., 'aws-s3')
  name: string;                        // Display name (e.g., 'AWS S3')
  category: AdapterCategory;
  compatibility: CompatibilityLevel;

  // Service Information
  serviceInfo: ServiceInfo;

  // Environment Configuration
  envVars: EnvVar[];
  envVarSecrets?: string[]; // Names of sensitive env vars that need special handling

  // Setup
  setupSteps: SetupStep[];
  setupNotes?: string[];

  // Testing
  testStrategy: TestStrategy;

  // Verification
  verification: VerificationMethod[];

  // Failure Modes
  failureModes: FailureMode[];

  // Caveats
  localCaveats: LocalCaveats;
  productionCaveats: ProductionCaveats;

  // Troubleshooting (service-specific)
  troubleshooting?: Record<string, Record<string, string>>;

  // Implementation reference
  implementationModule?: string;

  // Service-specific configurations
  healthcheck?: {
    endpoint?: string;
    description?: string;
    critical?: boolean;
  };
  typeGeneration?: {
    command?: string;
    localCommand?: string;
    description?: string;
    notes?: string[];
  };
  localDev?: {
    cliCommands?: string[];
    envDefaults?: Record<string, string>;
  };
  migrationStructure?: {
    tableName?: string;
    columns?: string[];
    pattern?: string;
    example?: string;
  };
  webhookEndpoint?: {
    path?: string;
    method?: string;
    rawBody?: boolean;
    events?: string[];
  };
  localTesting?: {
    cliCommand?: string;
    triggerCommands?: string[];
    testCards?: string[];
  };
  postSetupChecklist?: string[];
  uploadPatterns?: Record<string, {
    title?: string;
    description?: string;
    useWhen?: string[];
    pros?: string[];
    cons?: string[];
    securityNotes?: string[];
  }>;

  // Integration Template
  integrationTemplate: {
    packageName: string;           // npm package to install
    imports: string[];            // Required imports
    clientSetup: string;          // Code snippet for client setup
    basicUsage: string;           // Basic usage example
    envExample: string;          // Example .env entries
  };
}

export const ExternalAdapterSchema: z.ZodType<ExternalAdapter> = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(['storage', 'database', 'auth', 'payments', 'messaging', 'infrastructure']),
  compatibility: z.enum(['local-only', 'local-staging', 'production-ready']),
  serviceInfo: ServiceInfoSchema,
  envVars: EnvVarsSchema,
  envVarSecrets: z.array(z.string()).optional(),
  setupSteps: SetupStepsSchema,
  setupNotes: z.array(z.string()).optional(),
  testStrategy: TestStrategySchema,
  verification: z.array(VerificationMethodSchema),
  failureModes: FailureModesSchema,
  localCaveats: LocalCaveatsSchema,
  productionCaveats: ProductionCaveatsSchema,
  troubleshooting: z.record(z.string(), z.record(z.string(), z.string())).optional(),
  implementationModule: z.string().optional(),
  healthcheck: z.object({
    endpoint: z.string().optional(),
    description: z.string().optional(),
    critical: z.boolean().optional(),
  }).optional(),
  typeGeneration: z.object({
    command: z.string().optional(),
    localCommand: z.string().optional(),
    description: z.string().optional(),
    notes: z.array(z.string()).optional(),
  }).optional(),
  localDev: z.object({
    cliCommands: z.array(z.string()).optional(),
    envDefaults: z.record(z.string(), z.string()).optional(),
  }).optional(),
  migrationStructure: z.object({
    tableName: z.string().optional(),
    columns: z.array(z.string()).optional(),
    pattern: z.string().optional(),
    example: z.string().optional(),
  }).optional(),
  webhookEndpoint: z.object({
    path: z.string().optional(),
    method: z.string().optional(),
    rawBody: z.boolean().optional(),
    events: z.array(z.string()).optional(),
  }).optional(),
  localTesting: z.object({
    cliCommand: z.string().optional(),
    triggerCommands: z.array(z.string()).optional(),
    testCards: z.array(z.string()).optional(),
  }).optional(),
  postSetupChecklist: z.array(z.string()).optional(),
  uploadPatterns: z.record(z.string(), z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    useWhen: z.array(z.string()).optional(),
    pros: z.array(z.string()).optional(),
    cons: z.array(z.string()).optional(),
    securityNotes: z.array(z.string()).optional(),
  })).optional(),
  integrationTemplate: z.object({
    packageName: z.string(),
    imports: z.array(z.string()),
    clientSetup: z.string(),
    basicUsage: z.string(),
    envExample: z.string(),
  }),
});

// ============================================================================
// Adapter Registry
// ============================================================================

export interface AdapterRegistry {
  adapters: Map<string, ExternalAdapter>;
  getAll(): ExternalAdapter[];
  getByCategory(category: AdapterCategory): ExternalAdapter[];
  getById(id: string): ExternalAdapter | undefined;
  getCompatible(level: CompatibilityLevel): ExternalAdapter[];
}

export function createAdapterRegistry(adapters: ExternalAdapter[]): AdapterRegistry {
  const adapterMap = new Map<string, ExternalAdapter>();
  for (const adapter of adapters) {
    adapterMap.set(adapter.id, adapter);
  }

  return {
    adapters: adapterMap,
    getAll(): ExternalAdapter[] {
      return adapters;
    },
    getByCategory(category: AdapterCategory): ExternalAdapter[] {
      return adapters.filter(a => a.category === category);
    },
    getById(id: string): ExternalAdapter | undefined {
      return adapterMap.get(id);
    },
    getCompatible(level: CompatibilityLevel): ExternalAdapter[] {
      return adapters.filter(a => a.compatibility === level);
    },
  };
}
